package de.lancade.handheld;

import android.content.*;
import android.database.*;
import android.net.Uri;
import android.os.ParcelFileDescriptor;
import android.provider.OpenableColumns;
import java.io.*;

// Only the system installer receives a temporary read grant for this exact file.
public final class UpdateProvider extends ContentProvider {
    static final Uri URI=Uri.parse("content://de.lancade.handheld.updates/update.apk");
    static final String TYPE="application/vnd.android.package-archive";
    private File file(Uri uri){
        if(!URI.equals(uri)) throw new IllegalArgumentException();
        return new File(getContext().getCacheDir(),"update.apk");
    }
    public boolean onCreate(){return true;}
    public String getType(Uri uri){return URI.equals(uri)?TYPE:null;}
    public ParcelFileDescriptor openFile(Uri uri,String mode) throws FileNotFoundException {
        if(!"r".equals(mode))throw new FileNotFoundException();
        return ParcelFileDescriptor.open(file(uri),ParcelFileDescriptor.MODE_READ_ONLY);
    }
    public Cursor query(Uri uri,String[] columns,String where,String[] args,String sort){
        File f=file(uri);
        if(columns==null) columns=new String[]{OpenableColumns.DISPLAY_NAME,OpenableColumns.SIZE};
        MatrixCursor cursor=new MatrixCursor(columns);
        MatrixCursor.RowBuilder row=cursor.newRow();
        for(String col:columns){
            if(OpenableColumns.SIZE.equals(col))row.add(f.length());
            else if(OpenableColumns.DISPLAY_NAME.equals(col))row.add(f.getName());
            else row.add(null);
        }
        return cursor;
    }
    public Uri insert(Uri uri,ContentValues values){throw new UnsupportedOperationException();}
    public int delete(Uri uri,String where,String[] args){throw new UnsupportedOperationException();}
    public int update(Uri uri,ContentValues values,String where,String[] args){throw new UnsupportedOperationException();}
}
