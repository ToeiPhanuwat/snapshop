#!/bin/sh
# Runs as root only to prepare the picture folder; the application itself runs as "app".
# A folder that was deleted on the host is created again by Docker when the container restarts, but as one that
# only root can write. Only uploading pictures needs the folder, so the application starts also without it.

images="${PRODUCT_IMAGE_DIR:-/app/images}"
as_app="setpriv --reuid=app --regid=app --init-groups"

mkdir -p "$images" && { $as_app test -w "$images" || chown app "$images"; } ||
	echo "WARNING: could not prepare the picture folder $images, uploading pictures will fail" >&2

exec $as_app java -jar app.jar
