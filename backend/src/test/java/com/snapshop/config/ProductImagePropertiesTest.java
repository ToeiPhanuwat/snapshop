package com.snapshop.config;

import static org.assertj.core.api.Assertions.assertThat;

import java.nio.file.Path;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.WebApplicationContextRunner;
import org.springframework.boot.tomcat.servlet.TomcatServletWebServerFactory;
import org.springframework.boot.web.server.servlet.context.AnnotationConfigServletWebServerApplicationContext;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

class ProductImagePropertiesTest {

	@Configuration
	@EnableConfigurationProperties(ProductImageProperties.class)
	static class Config {
		@Bean
		TomcatServletWebServerFactory tomcat() {
			return new TomcatServletWebServerFactory(0);
		}
	}

	/** A real Tomcat, as in the running app: it is Tomcat that refuses a relative path read as a web resource. */
	private final WebApplicationContextRunner web = new WebApplicationContextRunner(
			AnnotationConfigServletWebServerApplicationContext::new).withUserConfiguration(Config.class);

	@Test
	void relativeFolderBindsInAWebApp() {
		web.withPropertyValues("snapshop.product-images.dir=../images").run(context -> {
			assertThat(context).hasNotFailed();
			assertThat(context.getBean(ProductImageProperties.class).path())
					.isEqualTo(Path.of("../images").toAbsolutePath().normalize());
		});
	}

	@Test
	void defaultIsTheImagesFolderBesideBackend() {
		web.run(context -> {
			assertThat(context).hasNotFailed();
			assertThat(context.getBean(ProductImageProperties.class).path())
					.isEqualTo(Path.of("../images").toAbsolutePath().normalize());
		});
	}
}
