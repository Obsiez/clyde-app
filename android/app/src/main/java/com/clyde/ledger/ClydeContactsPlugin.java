package com.clyde.ledger;

import android.Manifest;
import android.app.Activity;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.Intent;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.net.Uri;
import android.provider.ContactsContract;
import android.util.Base64;

import androidx.activity.result.ActivityResult;

import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.PermissionState;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import com.getcapacitor.annotation.Permission;
import com.getcapacitor.annotation.PermissionCallback;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.util.LinkedHashSet;
import java.util.Set;

@CapacitorPlugin(
    name = "ClydeContacts",
    permissions = {
        @Permission(
            alias = "contacts",
            strings = { Manifest.permission.READ_CONTACTS }
        )
    }
)
public class ClydeContactsPlugin extends Plugin {

    @PluginMethod
    public void pickContact(PluginCall call) {
        if (getPermissionState("contacts") != PermissionState.GRANTED) {
            requestPermissionForAlias("contacts", call, "contactsPermissionCallback");
            return;
        }
        launchContactPicker(call);
    }

    @PermissionCallback
    private void contactsPermissionCallback(PluginCall call) {
        if (getPermissionState("contacts") == PermissionState.GRANTED) {
            launchContactPicker(call);
        } else {
            call.reject("CONTACTS_PERMISSION_DENIED");
        }
    }

    private void launchContactPicker(PluginCall call) {
        try {
            Intent intent = new Intent(Intent.ACTION_PICK, ContactsContract.Contacts.CONTENT_URI);
            intent.setType(ContactsContract.Contacts.CONTENT_TYPE);
            startActivityForResult(call, intent, "contactPickerResult");
        } catch (Exception e) {
            call.reject("UNABLE_TO_OPEN_CONTACTS: " + e.getMessage());
        }
    }

    @ActivityCallback
    private void contactPickerResult(PluginCall call, ActivityResult result) {
        if (call == null) return;

        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null) {
            call.reject("USER_CANCELLED");
            return;
        }

        Uri contactUri = result.getData().getData();
        if (contactUri == null) {
            call.reject("USER_CANCELLED");
            return;
        }

        boolean includePhoto = call.getBoolean("includePhoto", true);
        ContentResolver resolver = getContext().getContentResolver();

        String contactId = null;
        String displayName = "";
        int hasPhoneNumber = 0;

        String[] projection = new String[] {
            ContactsContract.Contacts._ID,
            ContactsContract.Contacts.DISPLAY_NAME_PRIMARY,
            ContactsContract.Contacts.HAS_PHONE_NUMBER
        };

        try (Cursor cursor = resolver.query(contactUri, projection, null, null, null)) {
            if (cursor != null && cursor.moveToFirst()) {
                int idIdx = cursor.getColumnIndex(ContactsContract.Contacts._ID);
                int nameIdx = cursor.getColumnIndex(ContactsContract.Contacts.DISPLAY_NAME_PRIMARY);
                int hasPhoneIdx = cursor.getColumnIndex(ContactsContract.Contacts.HAS_PHONE_NUMBER);

                if (idIdx >= 0) contactId = cursor.getString(idIdx);
                if (nameIdx >= 0 && !cursor.isNull(nameIdx)) displayName = cursor.getString(nameIdx);
                if (hasPhoneIdx >= 0) hasPhoneNumber = cursor.getInt(hasPhoneIdx);
            }
        } catch (Exception e) {
            call.reject("FAILED_TO_READ_CONTACT: " + e.getMessage());
            return;
        }

        Set<String> phones = new LinkedHashSet<>();
        if (contactId != null && hasPhoneNumber > 0) {
            try (Cursor phoneCursor = resolver.query(
                ContactsContract.CommonDataKinds.Phone.CONTENT_URI,
                new String[] { ContactsContract.CommonDataKinds.Phone.NUMBER },
                ContactsContract.CommonDataKinds.Phone.CONTACT_ID + " = ?",
                new String[] { contactId },
                null
            )) {
                while (phoneCursor != null && phoneCursor.moveToNext()) {
                    int numIdx = phoneCursor.getColumnIndex(ContactsContract.CommonDataKinds.Phone.NUMBER);
                    if (numIdx >= 0) {
                        String raw = phoneCursor.getString(numIdx);
                        if (raw != null && !raw.trim().isEmpty()) {
                            phones.add(raw.trim());
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        String photoDataUrl = null;
        boolean hasPhoto = false;

        if (includePhoto && contactId != null) {
            try {
                long idLong = Long.parseLong(contactId);
                Uri photoBaseUri = ContentUris.withAppendedId(ContactsContract.Contacts.CONTENT_URI, idLong);
                // Try full-resolution photo first, fall back to thumbnail stream
                InputStream photoStream = ContactsContract.Contacts.openContactPhotoInputStream(resolver, photoBaseUri, true);
                if (photoStream == null) {
                    photoStream = ContactsContract.Contacts.openContactPhotoInputStream(resolver, photoBaseUri, false);
                }
                if (photoStream != null) {
                    try (InputStream stream = photoStream) {
                        Bitmap decoded = BitmapFactory.decodeStream(stream);
                        if (decoded != null) {
                            photoDataUrl = encodeOptimizedSquareAvatar(decoded);
                            hasPhoto = photoDataUrl != null;
                            decoded.recycle();
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        JSArray phoneArray = new JSArray();
        for (String phone : phones) {
            phoneArray.put(phone);
        }

        JSObject ret = new JSObject();
        ret.put("name", displayName != null ? displayName : "");
        ret.put("phoneNumbers", phoneArray);
        ret.put("hasPhoto", hasPhoto);
        if (photoDataUrl != null) {
            ret.put("photoDataUrl", photoDataUrl);
        }
        call.resolve(ret);
    }

    /**
     * Center-crops and compresses contact photo into a crisp square JPEG data URL
     * sized to stay well under CLYDE's 18 KB Firestore avatar ceiling.
     */
    private String encodeOptimizedSquareAvatar(Bitmap source) {
        int width = source.getWidth();
        int height = source.getHeight();
        int size = Math.min(width, height);
        int x = (width - size) / 2;
        int y = (height - size) / 2;

        Bitmap cropped = Bitmap.createBitmap(source, x, y, size, size);
        int targetDim = 160;
        Bitmap scaled = Bitmap.createScaledBitmap(cropped, targetDim, targetDim, true);
        if (cropped != source) cropped.recycle();

        int quality = 78;
        ByteArrayOutputStream baos = new ByteArrayOutputStream();
        scaled.compress(Bitmap.CompressFormat.JPEG, quality, baos);

        while (baos.size() > 14000 && quality > 42) {
            baos.reset();
            quality -= 10;
            scaled.compress(Bitmap.CompressFormat.JPEG, quality, baos);
        }

        scaled.recycle();
        byte[] bytes = baos.toByteArray();
        if (bytes.length == 0) return null;
        return "data:image/jpeg;base64," + Base64.encodeToString(bytes, Base64.NO_WRAP);
    }
}
