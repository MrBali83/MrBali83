#!/bin/bash
# Usage: android/build.sh <out.apk>  (needs SDK=build tools dir parent, KEYS=dir with driverbro.jks + password.txt)
set -e; cd "$(dirname "$0")"; SDK=${SDK:-/tmp/sdk}; KEYS=${KEYS:-/mnt/project-files/driverbro/signing}; BT=$SDK/bt/android-15; JAR=$SDK/pf/android-35/android.jar; O=$(mktemp -d)
mkdir -p assets; cp ../dist/index.html assets/; ID=$(grep -o 'name="build" content="[^"]*' assets/index.html | head -1 | sed 's/.*"//'); sed "s/{BUILDID}/$ID/" AndroidManifest.xml > $O/AndroidManifest.xml
$BT/aapt2 compile --dir res -o $O/res.zip; $BT/aapt2 link -o $O/a.apk -I $JAR --manifest $O/AndroidManifest.xml -A assets --min-sdk-version 26 --target-sdk-version 35 $O/res.zip
javac -nowarn --release 11 -cp $JAR -d $O/c $(find java -name '*.java'); $BT/d8 --release --min-api 26 --lib $JAR --output $O $(find $O/c -name '*.class')
(cd $O && zip -qj a.apk classes.dex); $BT/zipalign -f -p 4 $O/a.apk $O/b.apk
$BT/apksigner sign --ks $KEYS/driverbro.jks --ks-pass file:$KEYS/password.txt --out "$1" $O/b.apk; rm -rf $O
