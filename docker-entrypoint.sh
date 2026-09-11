#!/bin/sh
set -eu

mkdir -p /app/uploads
chown -R spring:spring /app/uploads

exec runuser -u spring -- java -jar /app/app.jar
