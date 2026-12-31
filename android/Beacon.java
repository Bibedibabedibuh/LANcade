package de.lancade.handheld;

import java.net.*;
import java.util.regex.*;

final class Beacon {
    private static final Pattern FORMAT=Pattern.compile("LANcade(TV)?/([12]) ([0-9]{4}) ([0-9]{1,4}\\.[0-9]{1,3}\\.[0-9]{1,3})(?: ([^\\p{Cc}\\p{Cs}\\u2028-\\u202e\\u2066-\\u2069\\ufffd]{1,24}))?");
    final String host,version,name;

    private Beacon(String host,String version,String name){
        this.host=host;
        this.version=version;
        this.name=name;
    }

    static Beacon parse(InetAddress source,String message,boolean tv){
        if(!(source instanceof Inet4Address) || !source.isSiteLocalAddress())return null;
        Matcher match=FORMAT.matcher(message);
        if(!match.matches() || tv!=(match.group(1)!=null))return null;
        String name=match.group(5);
        if(match.group(2).equals("2")!=(name!=null))return null;
        if(name!=null && (!name.equals(name.trim()) || name.codePointCount(0,name.length())>24))return null;
        int port=Integer.parseInt(match.group(3));
        if(port<8787 || port>8816)return null;
        return new Beacon(source.getHostAddress()+":"+port,match.group(4),name);
    }

    static boolean sameSubnet(InetAddress local,int prefix,InetAddress source){
        if(!(local instanceof Inet4Address) || !(source instanceof Inet4Address) ||
           !local.isSiteLocalAddress() || local.equals(source) || prefix<1 || prefix>32)return false;
        byte[] a=local.getAddress(),b=source.getAddress();
        for(int i=0;prefix>0;i++,prefix-=8){
            int mask=0xff << Math.max(0,8-prefix);
            if(((a[i]^b[i]) & mask)!=0)return false;
        }
        return true;
    }
}
