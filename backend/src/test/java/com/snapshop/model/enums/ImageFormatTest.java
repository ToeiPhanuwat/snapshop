package com.snapshop.model.enums;

import static com.snapshop.TestImages.JPEG;
import static com.snapshop.TestImages.PNG;
import static com.snapshop.TestImages.WEBP;
import static org.assertj.core.api.Assertions.assertThat;

import java.nio.charset.StandardCharsets;
import org.junit.jupiter.api.Test;

class ImageFormatTest {

	@Test
	void readsTheFormatFromTheFirstBytes() {
		assertThat(ImageFormat.detect(JPEG)).contains(ImageFormat.JPEG);
		assertThat(ImageFormat.detect(PNG)).contains(ImageFormat.PNG);
		assertThat(ImageFormat.detect(WEBP)).contains(ImageFormat.WEBP);
	}

	@Test
	void refusesWhatIsNotAPictureOrIsCutShort() {
		assertThat(ImageFormat.detect("GIF89a".getBytes(StandardCharsets.US_ASCII))).isEmpty();
		assertThat(ImageFormat.detect("RIFF\0\0\0\0WAVEfmt ".getBytes(StandardCharsets.US_ASCII))).isEmpty();
		assertThat(ImageFormat.detect(new byte[] {(byte) 0xFF, (byte) 0xD8})).isEmpty();
		assertThat(ImageFormat.detect(new byte[0])).isEmpty();
	}

	@Test
	void namesTheMediaTypeAndFileExtension() {
		assertThat(ImageFormat.JPEG.mediaType()).isEqualTo("image/jpeg");
		assertThat(ImageFormat.JPEG.extension()).isEqualTo("jpg");
		assertThat(ImageFormat.WEBP.mediaType()).isEqualTo("image/webp");
		assertThat(ImageFormat.PNG.extension()).isEqualTo("png");
	}

}
