// One contact picked in the phone's own contact picker. Android gives the app
// the one row picked with no permission: its name and number. After the pick,
// Mhizha asks for READ_CONTACTS, only to read that contact's email and address;
// refused, the name and number still fill (spec: Phone numbers).
package expo.modules.phonecontact

import android.Manifest
import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.ContactsContract.CommonDataKinds.Email
import android.provider.ContactsContract.CommonDataKinds.Phone
import android.provider.ContactsContract.CommonDataKinds.StructuredPostal
import android.provider.ContactsContract.Data
import expo.modules.interfaces.permissions.PermissionsStatus
import expo.modules.kotlin.Promise
import expo.modules.kotlin.activityresult.AppContextActivityResultContract
import expo.modules.kotlin.activityresult.AppContextActivityResultLauncher
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Coroutine
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import java.io.Serializable

class PickPhoneInput : Serializable

/** Opens the picker on phone numbers: the User picks a contact's number. */
class PickPhoneContract : AppContextActivityResultContract<PickPhoneInput, Uri?> {
  override fun createIntent(context: Context, input: PickPhoneInput): Intent =
    Intent(Intent.ACTION_PICK, Phone.CONTENT_URI)

  override fun parseResult(input: PickPhoneInput, resultCode: Int, intent: Intent?): Uri? =
    if (resultCode == Activity.RESULT_OK) intent?.data else null
}

class PhoneContactModule : Module() {
  private lateinit var picker: AppContextActivityResultLauncher<PickPhoneInput, Uri?>

  override fun definition() = ModuleDefinition {
    Name("PhoneContact")

    RegisterActivityContracts {
      picker = registerForActivityResult(PickPhoneContract())
    }

    // Resolves { id, name, number }, or null when the User backs out. Needs no permission.
    AsyncFunction("pick") Coroutine { ->
      val uri = picker.launch(PickPhoneInput()) ?: return@Coroutine null
      val resolver = appContext.reactContext?.contentResolver ?: throw Exceptions.ReactContextLost()
      withContext(Dispatchers.IO) {
        resolver.query(uri, arrayOf(Phone.CONTACT_ID, Phone.DISPLAY_NAME, Phone.NUMBER), null, null, null)?.use { row ->
          if (row.moveToFirst()) mapOf("id" to row.getString(0), "name" to row.getString(1), "number" to row.getString(2)) else null
        }
      }
    }

    // Asks for READ_CONTACTS; true when allowed. Refused or "don't ask again" gives false.
    AsyncFunction("askToRead") { promise: Promise ->
      val permissions = appContext.permissions
      if (permissions == null) {
        promise.resolve(false)
        return@AsyncFunction
      }
      permissions.askForPermissions(
        { result -> promise.resolve(result[Manifest.permission.READ_CONTACTS]?.status == PermissionsStatus.GRANTED) },
        Manifest.permission.READ_CONTACTS,
      )
    }

    // The picked contact's emails and postal addresses. Needs READ_CONTACTS.
    AsyncFunction("details") Coroutine { id: String ->
      val resolver = appContext.reactContext?.contentResolver ?: throw Exceptions.ReactContextLost()
      withContext(Dispatchers.IO) {
        val emails = mutableListOf<String?>()
        val addresses = mutableListOf<Map<String, String?>>()
        resolver.query(
          Data.CONTENT_URI,
          arrayOf(Data.MIMETYPE, Email.ADDRESS, StructuredPostal.STREET, StructuredPostal.CITY, StructuredPostal.REGION, StructuredPostal.COUNTRY),
          "${Data.CONTACT_ID} = ? AND ${Data.MIMETYPE} IN (?, ?)",
          arrayOf(id, Email.CONTENT_ITEM_TYPE, StructuredPostal.CONTENT_ITEM_TYPE),
          "${Data.IS_PRIMARY} DESC",
        )?.use { row ->
          while (row.moveToNext()) {
            if (row.getString(0) == Email.CONTENT_ITEM_TYPE) {
              emails.add(row.getString(1))
            } else {
              addresses.add(mapOf("street" to row.getString(2), "city" to row.getString(3), "region" to row.getString(4), "country" to row.getString(5)))
            }
          }
        }
        mapOf("emails" to emails, "addresses" to addresses)
      }
    }
  }
}
