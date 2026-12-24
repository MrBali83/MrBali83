#!/bin/bash
# Usage: android/build.sh <out.apk>  (after node build.mjs; needs SDK = folder with build-tools 35 and platform 35, KEYS = folder with the signing key and password.txt)
# The progress file, its provider for DriverBro, the updater, the backup files and the position for the weather are DriverBro's own classes, taken fresh at every build under this app's package name.
set -e; OUT=$(realpath -m "$1"); cd "$(dirname "$0")"; SDK=${SDK:-/tmp/sdk}; KEYS=${KEYS:-/mnt/project-files/driverbro/signing}; SHELLSRC=${SHELLSRC:-/mnt/project-files/driverbro/source/android/java/eu/mrbali83/driverbro}; BT=$SDK/bt/android-15; JAR=$SDK/pf/android-35/android.jar; O=$(mktemp -d)
V=$(sed -n 's/.*versionName="\([0-9.]*\)".*/\1/p' AndroidManifest.xml); grep -q "version:\"$V\"" ../dist/index.html || { echo "dist/index.html is not version $V"; exit 1; } # else the update button would never go away
mkdir -p $O/assets $O/java; cp ../dist/index.html $O/assets/; cp -r java/* $O/java/
for f in Store Updater Backup Place Progress; do sed 's/eu\.mrbali83\.driverbro/eu.mrbali83.zombiedrive/g; s/driverbro\.shell/zombiedrive.shell/; s/Not a DriverBro file/Not a Zombie Survivor Drive file/' $SHELLSRC/$f.java > $O/java/eu/mrbali83/zombiedrive/$f.java; done
$BT/aapt2 compile --dir res -o $O/res.zip; $BT/aapt2 link -o $O/a.apk -I $JAR --manifest AndroidManifest.xml -A $O/assets --min-sdk-version 26 --target-sdk-version 35 $O/res.zip
javac -nowarn --release 11 -cp $JAR -d $O/c $(find $O/java -name '*.java'); $BT/d8 --release --min-api 26 --lib $JAR --output $O $(find $O/c -name '*.class')
(cd $O && zip -qj a.apk classes.dex); $BT/zipalign -f -p 4 $O/a.apk $O/b.apk
$BT/apksigner sign --ks $KEYS/driverbro.jks --ks-pass file:$KEYS/password.txt --out "$OUT" $O/b.apk; rm -rf $O
