package com.snapshop;

import java.nio.charset.StandardCharsets;

/** The first bytes of each picture format: enough for format detection, which reads nothing further. */
public final class TestImages {

	public static final byte[] JPEG = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0x10};
	public static final byte[] PNG = {(byte) 0x89, 'P', 'N', 'G', '\r', '\n', 0x1A, '\n', 0, 0};
	public static final byte[] WEBP = "RIFF\0\0\0\0WEBPVP8 ".getBytes(StandardCharsets.US_ASCII);

	private TestImages() {
	}

}
