package com.snapshop.exception;

/** The picture folder cannot be written or read: a server set-up problem, told to the admin in words. */
public class ImageStorageException extends RuntimeException {

	public ImageStorageException(String message, Throwable cause) {
		super(message, cause);
	}

}
