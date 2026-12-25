package android.util;

/* el Base64 de Android, para probar en el PC */
public class Base64 {
    public static final int DEFAULT = 0, URL_SAFE = 8;
    public static byte[] decode(String t, int que) { return que == URL_SAFE ? java.util.Base64.getUrlDecoder().decode(t) : java.util.Base64.getMimeDecoder().decode(t); }
}
