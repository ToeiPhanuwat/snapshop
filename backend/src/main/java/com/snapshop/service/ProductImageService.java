package com.snapshop.service;

import com.snapshop.config.ProductImageProperties;
import com.snapshop.dto.response.MissingImagesResponse;
import com.snapshop.dto.response.ProductImageTargetResponse;
import com.snapshop.enums.ImageFormat;
import com.snapshop.exception.BusinessRuleException;
import com.snapshop.exception.ImageStorageException;
import com.snapshop.exception.InvalidRequestException;
import com.snapshop.exception.NotFoundException;
import com.snapshop.repository.ProductImageRepository;
import com.snapshop.repository.ProductImageTargetRow;
import com.snapshop.repository.UploadedPictureRow;
import com.snapshop.service.importing.ProductName;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;
import java.util.stream.Stream;
import org.springframework.stereotype.Service;

/**
 * Pictures an admin uploads, named by the id of the item they are uploaded for. Other items can use the same file
 * once an admin confirms it ({@link ImageReviewService}). The file goes to disk first and only then is it
 * recorded, so a crash halfway leaves the old picture in use and uploading again finishes the job.
 * <p>
 * Uploading and reading the same item take one lock, so two uploads in different formats cannot leave the record
 * and the files disagreeing, and a reader never meets a file that a format change is removing. The backend runs
 * as a single instance; more instances sharing one folder would need a lock outside the process.
 */
@Service
public class ProductImageService {

	public static final int MAX_BYTES = 5 * 1024 * 1024;
	static final int MAX_LOOKUP = 500;

	/** A picture read from disk, ready to be served. */
	public record StoredImage(byte[] bytes, ImageFormat format) {
	}

	private final Object[] locks = new Object[64];
	private final ProductImageRepository images;
	private final Path dir;

	public ProductImageService(ProductImageRepository images, ProductImageProperties properties) {
		this.images = images;
		this.dir = properties.path();
		for (int i = 0; i < locks.length; i++) {
			locks[i] = new Object();
		}
	}

	/** The items among these ids that can take a picture; ids with no current item are left out. */
	public List<ProductImageTargetResponse> targets(Collection<Long> itemIds) {
		List<Long> ids = itemIds.stream().distinct().toList();
		if (ids.size() > MAX_LOOKUP) {
			throw new InvalidRequestException("ค้นได้ครั้งละไม่เกิน " + MAX_LOOKUP + " รหัสสินค้า");
		}
		return ids.isEmpty() ? List.of()
				: images.findTargets(ids).stream().map(ProductImageService::response).toList();
	}

	/** Items with no picture at all, per search keyword. */
	public List<MissingImagesResponse> missing() {
		return images.findMissing();
	}

	/**
	 * Puts the picture in place for the item, replacing the one it had; items that used that one are left without.
	 * Files of the item in any other format are removed afterwards, including ones left by an upload that crashed
	 * before its clean-up.
	 */
	public ProductImageTargetResponse upload(long itemId, byte[] bytes) {
		ImageFormat format = checkedFormat(bytes);
		images.findTarget(itemId).orElseThrow(() -> new NotFoundException("ไม่พบรหัสสินค้า " + itemId + " ในระบบ"));
		synchronized (lockFor(itemId)) {
			write(fileOf(itemId, format), bytes);
			images.save(itemId, format, bytes.length);
			for (ImageFormat other : ImageFormat.values()) {
				if (other != format) {
					deleteIfPresent(fileOf(itemId, other));
				}
			}
		}
		return images.findTarget(itemId).map(ProductImageService::response).orElseThrow();
	}

	/** The pictures that were uploaded and whose file is still in the folder, by item id. */
	public List<UploadedPictureRow> uploaded() {
		Set<Path> files = files();
		return images.findUploaded().stream().filter(p -> files.contains(fileOf(p.itemId(), p.format()))).toList();
	}

	/**
	 * Lets the items use the picture uploaded for another one of their name group and rule group. Their own files are
	 * removed afterwards, each under its own lock: holding two locks at once could block two requests on each other.
	 *
	 * @param version the version of the picture the admin confirmed
	 */
	public void share(long pictureItemId, int version, Collection<Long> itemIds) {
		Set<Long> ids = Set.copyOf(itemIds);
		synchronized (lockFor(pictureItemId)) {
			if (images.findFormat(pictureItemId).filter(f -> Files.exists(fileOf(pictureItemId, f))).isEmpty()) {
				throw new BusinessRuleException("ไม่พบไฟล์ของรูปนี้ อัปโหลดใหม่ที่หน้านำเข้ารูปสินค้า");
			}
			if (!images.share(pictureItemId, version, ids)) {
				throw new BusinessRuleException("รูปหรือกลุ่มของสินค้าเปลี่ยนไปแล้ว รีเฟรชหน้าแล้วตรวจใหม่");
			}
		}
		ids.forEach(this::deleteUnusedFiles);
	}

	/** The item's own uploaded picture; empty when it has none, or its file is gone from the folder. */
	public Optional<StoredImage> find(long itemId) {
		synchronized (lockFor(itemId)) {
			return images.findFormat(itemId).flatMap(format -> read(fileOf(itemId, format))
					.map(bytes -> new StoredImage(bytes, format)));
		}
	}

	private void deleteUnusedFiles(long itemId) {
		synchronized (lockFor(itemId)) {
			if (images.findFormat(itemId).isEmpty()) {
				for (ImageFormat format : ImageFormat.values()) {
					deleteIfPresent(fileOf(itemId, format));
				}
			}
		}
	}

	private static ProductImageTargetResponse response(ProductImageTargetRow t) {
		return new ProductImageTargetResponse(t.itemId(), new ProductName(t.namePrefix(), t.nameCore()).raw(),
				t.shopName(), t.typeName(), t.feedImageUrl(), t.uploadedImageUrl(), t.sharedCount());
	}

	private static ImageFormat checkedFormat(byte[] bytes) {
		if (bytes.length == 0) {
			throw new InvalidRequestException("ไฟล์ว่าง");
		}
		if (bytes.length > MAX_BYTES) {
			throw new InvalidRequestException("ไฟล์ใหญ่เกิน 5MB");
		}
		return ImageFormat.detect(bytes)
				.orElseThrow(() -> new InvalidRequestException("รองรับเฉพาะไฟล์รูป JPG, PNG, WEBP"));
	}

	private Object lockFor(long itemId) {
		return locks[Math.floorMod(Long.hashCode(itemId), locks.length)];
	}

	private Path fileOf(long itemId, ImageFormat format) {
		return dir.resolve(itemId + "." + format.extension());
	}

	/** Writes beside the target, then moves it over in one step, so a reader never sees half a file. */
	private void write(Path target, byte[] bytes) {
		try {
			Files.createDirectories(dir);
			Path part = Files.createTempFile(dir, target.getFileName() + "-", ".part");
			try {
				Files.write(part, bytes);
				Files.move(part, target, StandardCopyOption.REPLACE_EXISTING, StandardCopyOption.ATOMIC_MOVE);
			} finally {
				Files.deleteIfExists(part);
			}
		} catch (IOException e) {
			throw new ImageStorageException("บันทึกรูปไม่สำเร็จ: โฟลเดอร์รูป (" + dir
					+ ") ถูกลบหรือ backend เขียนไม่ได้ รีสตาร์ต backend แล้วลองใหม่", e);
		}
	}

	private Set<Path> files() {
		try (Stream<Path> files = Files.list(dir)) {
			return files.collect(Collectors.toSet());
		} catch (NoSuchFileException e) {
			return Set.of();
		} catch (IOException e) {
			throw new ImageStorageException("อ่านโฟลเดอร์รูปไม่สำเร็จ: " + dir, e);
		}
	}

	private static Optional<byte[]> read(Path file) {
		try {
			return Optional.of(Files.readAllBytes(file));
		} catch (NoSuchFileException e) {
			return Optional.empty();
		} catch (IOException e) {
			throw new ImageStorageException("อ่านรูปไม่สำเร็จ: " + file, e);
		}
	}

	private void deleteIfPresent(Path file) {
		try {
			Files.deleteIfExists(file);
		} catch (IOException e) {
			throw new ImageStorageException("ลบรูปเดิมไม่สำเร็จ: ตรวจว่า backend เขียนโฟลเดอร์รูปได้ (" + dir + ")", e);
		}
	}

}
