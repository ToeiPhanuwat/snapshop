package com.snapshop.config;

import java.nio.file.Path;
import org.springframework.boot.context.properties.ConfigurationProperties;
import org.springframework.boot.context.properties.bind.DefaultValue;

/**
 * @param dir folder holding the pictures an admin uploaded, one file per item named by its item id. On a dev machine
 *            it is images/ at the project root (the default is relative to backend/, where mvnw runs, so it
 *            matches the folder Docker mounts); on the production server it is a folder on the server's disk.
 */
@ConfigurationProperties("snapshop.product-images")
public record ProductImageProperties(@DefaultValue("../images") String dir) {

	/**
	 * The folder as an absolute path. Bound as text and converted here because Spring reads a relative
	 * {@code Path} value as a web resource, which Tomcat refuses for "../images".
	 */
	public Path path() {
		return Path.of(dir).toAbsolutePath().normalize();
	}
}
