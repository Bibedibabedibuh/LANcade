package de.lancade.handheld;

import java.io.*;
import java.security.*;
import java.net.URL;

final class Release {
    static final String REPO = "Bibedibabedibuh/LANcade";
    final String version, name;
    final int code;

    Release(String tag) throws IOException {
        if (!tag.matches("desktop-(0|[1-9][0-9]{0,3})(\\.(0|[1-9][0-9]{0,2})){2}"))
            throw new IOException("Ungültige Version");
        version = tag.substring(8);
        String[] parts = version.split("\\.");
        long n = Long.parseLong(parts[0])*1000000 + Integer.parseInt(parts[1])*1000 + Integer.parseInt(parts[2]);
        if (n < 1 || n > 2100000000) throw new IOException("Ungültiger Versionscode");
        code = (int)n;
        name = "LANcade-" + version + "-Android.apk";
    }

    URL download() throws IOException {
        return new URL("https://github.com/" + REPO + "/releases/download/desktop-" + version + "/" + name);
    }

    enum Action { CURRENT, OFFER_DOWNLOAD, DOWNLOAD }

    Action check(long installed, int minimum, boolean manual) throws IOException {
        if (code < minimum) throw new IOException("Älteres Release als das bekannte Pflichtupdate");
        if (code <= installed) return Action.CURRENT;
        return manual ? Action.OFFER_DOWNLOAD : Action.DOWNLOAD;
    }

    static void validateMetadata(long size, String digest) throws IOException {
        if (size <= 0 || size > 512L*1024*1024 || !digest.matches("sha256:[0-9a-f]{64}"))
            throw new IOException("Ungültige APK-Metadaten");
    }

    static void copy(InputStream input, OutputStream output, long size, String digest,
                     java.util.function.IntConsumer progress) throws Exception {
        validateMetadata(size,digest);
        MessageDigest sha = MessageDigest.getInstance("SHA-256");
        byte[] buffer = new byte[65536];
        long count = 0;
        int previous = -1;
        for (int n; (n=input.read(buffer)) != -1;) {
            if (Thread.currentThread().isInterrupted() || (count+=n)>size) throw new IOException("Download abgebrochen");
            sha.update(buffer,0,n);
            output.write(buffer,0,n);
            int pct = (int)(100*count/size);
            if (pct != previous) progress.accept(previous=pct);
        }
        StringBuilder actual = new StringBuilder("sha256:");
        for (byte b : sha.digest()) actual.append(String.format("%02x",b & 255));
        if (count != size || !digest.contentEquals(actual)) throw new IOException("APK-Prüfsumme oder Größe falsch");
    }
}
