package expo.modules.contactpicker

import android.app.Activity
import android.content.Intent
import android.net.Uri
import android.provider.ContactsContract
import expo.modules.kotlin.Promise
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

private const val PICK_CONTACT_REQUEST = 4731

/**
 * Opens Android's own contact picker. The picker returns one row for the chosen
 * contact, and Android grants read access to that row only, so this module needs
 * no contacts permission and never reads the rest of the address book.
 */
class ContactPickerModule : Module() {
  private var pending: Promise? = null

  override fun definition() = ModuleDefinition {
    Name("ContactPicker")

    AsyncFunction("pickContact") { promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exception("The contacts cannot be opened right now.")
      if (pending != null) throw Exception("A contact is already being picked.")
      pending = promise
      val intent = Intent(Intent.ACTION_PICK, ContactsContract.CommonDataKinds.Phone.CONTENT_URI)
      activity.startActivityForResult(intent, PICK_CONTACT_REQUEST)
    }

    OnActivityResult { _, payload ->
      if (payload.requestCode != PICK_CONTACT_REQUEST) return@OnActivityResult
      val waiting = pending ?: return@OnActivityResult
      pending = null
      val uri: Uri? = payload.data?.data
      if (payload.resultCode != Activity.RESULT_OK || uri == null) {
        waiting.resolve(null)
        return@OnActivityResult
      }
      waiting.resolve(readContact(uri))
    }
  }

  private fun readContact(uri: Uri): Map<String, String>? {
    val context = appContext.reactContext ?: return null
    val columns = arrayOf(ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER)
    context.contentResolver.query(uri, columns, null, null, null)?.use { cursor ->
      if (cursor.moveToFirst()) {
        return mapOf(
          "name" to (cursor.getString(0) ?: ""),
          "phone" to (cursor.getString(1) ?: ""),
        )
      }
    }
    return null
  }
}
