package de.lancade.handheld;

import java.io.*;
import java.util.*;

public final class ReleaseTest {
    interface Operation { void run() throws Exception; }
    static void reject(Operation op) throws Exception {
        try { op.run(); } catch(IOException expected) {return;}
        throw new AssertionError("Invalid input accepted");
    }
    static void download(String content, long size, String hash) throws Exception {
        byte[] source=content.getBytes("UTF-8");
        ByteArrayOutputStream result=new ByteArrayOutputStream();
        int[] last={-1};
        Release.copy(new ByteArrayInputStream(source),result,size,hash,p->last[0]=p);
        if(last[0]!=100 || !Arrays.equals(source,result.toByteArray())) throw new AssertionError();
    }
    public static void main(String[] args) throws Exception {
        Release release=new Release("desktop-1.30.0");
        Release update=new Release("desktop-1.31.0");
        if(update.check(release.code,0,true)!=Release.Action.OFFER_DOWNLOAD ||
           update.check(release.code,0,false)!=Release.Action.DOWNLOAD ||
           update.check(release.code,update.code,true)!=Release.Action.OFFER_DOWNLOAD ||
           update.check(update.code,update.code,true)!=Release.Action.CURRENT ||
           release.check(update.code,0,false)!=Release.Action.CURRENT) throw new AssertionError("Update selection");
        reject(()->release.check(release.code,update.code,true));
        reject(()->release.check(release.code,update.code,false));
        if(release.code!=1030000 || release.code<=new Release("desktop-1.29.99").code ||
          !release.download().toString().equals("https://github.com/Bibedibabedibuh/LANcade/releases/download/desktop-1.30.0/LANcade-1.30.0-Android.apk"))
            throw new AssertionError();
        for(String tag:new String[]{"desktop-1.30.0-beta","desktop-1.1000.0","desktop-1.0.1000","desktop-0.0.0","desktop-9999.1.1","../update","desktop-01.30.0"})
            reject(()->new Release(tag));
        String digest="sha256:ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad";
        download("abc",3,digest);
        reject(()->download("ab",3,digest));
        reject(()->download("abcd",3,digest));
        reject(()->download("abd",3,digest));
        reject(()->download("abc",3,""));
        reject(()->download("",0,digest));
        reject(()->download("abc",536870913,digest));
        System.out.println("PASS manual and automatic Android updates, mandatory minimum, GitHub URL, size limits and SHA-256");
    }
}
