package com.snapshop.service;

import com.snapshop.config.ProductImageProperties;
import com.snapshop.dto.response.MissingImagesResponse;
import com.snapshop.dto.response.ProductImageTargetResponse;
import com.snapshop.enums.ImageFormat;
import com.snapshop.exception.ImageStorageException;
import com.snapshop.exception.InvalidRequestException;
import com.snapshop.exception.NotFoundException;
import com.snapshop.repository.ProductImageRepository;
import com.snapshop.repository.ProductImageTargetRow;
import com.snapshop.service.importing.ProductName;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.NoSuchFileException;
import java.nio.file.Path;
import java.nio.file.StandardCopyOption;
import java.util.Collection;
import java.util.List;
import java.util.Optional;
import org.springframework.stereotype.Service;

/**
 * Pictures an admin uploads, one per item, named by the item id. The file goes to disk first and only then is it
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
	 * Puts the picture in place for the item, replacing the one it had. Files of the item in any other format are
	 * removed afterwards, including ones left by an upload that crashed before its clean-up.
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

	/** The item's uploaded picture; empty when it has none, or its file is gone from the folder. */
	public Optional<StoredImage> find(long itemId) {
		synchronized (lockFor(itemId)) {
			return images.findFormat(itemId).flatMap(format -> read(fileOf(itemId, format))
					.map(bytes -> new StoredImage(bytes, format)));
		}
	}

	private static ProductImageTargetResponse response(ProductImageTargetRow t) {
		return new ProductImageTargetResponse(t.itemId(), new ProductName(t.namePrefix(), t.nameCore()).raw(),
				t.shopName(), t.typeName(), t.feedImageUrl(), t.uploadedImageUrl());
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
			throw new ImageStorageException("บันทึกรูปไม่สำเร็จ: ตรวจว่าโฟลเดอร์รูปมีอยู่และ backend เขียนได้ (" + dir + ")", e);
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
