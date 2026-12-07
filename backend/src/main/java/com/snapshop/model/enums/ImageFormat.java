package com.snapshop.model.enums;

import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.Optional;

/**
 * The picture formats an admin may upload. The format is read from the file's own first bytes, never from its name
 * or the type the browser claims, so a file that is not really a picture is refused.
 */
public enum ImageFormat {

	JPEG("image/jpeg", "jpg"),
	PNG("image/png", "png"),
	WEBP("image/webp", "webp");

	private static final byte[] JPEG_START = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF};
	private static final byte[] PNG_START = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n'};
	private static final byte[] RIFF = "RIFF".getBytes(StandardCharsets.US_ASCII);
	private static final byte[] WEBP_MARK = "WEBP".getBytes(StandardCharsets.US_ASCII);

	private final String mediaType;
	private final String extension;

	ImageFormat(String mediaType, String extension) {
		this.mediaType = mediaType;
		this.extension = extension;
	}

	public String mediaType() {
		return mediaType;
	}

	public String extension() {
		return extension;
	}

	public static Optional<ImageFormat> detect(byte[] bytes) {
		if (startsWith(bytes, 0, JPEG_START)) {
			return Optional.of(JPEG);
		}
		if (startsWith(bytes, 0, PNG_START)) {
			return Optional.of(PNG);
		}
		if (startsWith(bytes, 0, RIFF) && startsWith(bytes, 8, WEBP_MARK)) {
			return Optional.of(WEBP);
		}
		return Optional.empty();
	}

	private static boolean startsWith(byte[] bytes, int offset, byte[] prefix) {
		return bytes.length >= offset + prefix.length
				&& Arrays.equals(bytes, offset, offset + prefix.length, prefix, 0, prefix.length);
	}

}
