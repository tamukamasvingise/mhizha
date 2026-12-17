// One contact's name and number, picked in the phone's own contact picker.
// Android gives the app access to the one row picked, so Mhizha never asks to
// read all contacts (spec: Phone numbers).
package expo.modules.phonecontact

import android.app.Activity
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.provider.ContactsContract.CommonDataKinds.Phone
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

    // Resolves { name, number }, or null when the User backs out.
    AsyncFunction("pick") Coroutine { ->
      val uri = picker.launch(PickPhoneInput()) ?: return@Coroutine null
      val resolver = appContext.reactContext?.contentResolver ?: throw Exceptions.ReactContextLost()
      withContext(Dispatchers.IO) {
        resolver.query(uri, arrayOf(Phone.DISPLAY_NAME, Phone.NUMBER), null, null, null)?.use { row ->
          if (row.moveToFirst()) mapOf("name" to row.getString(0), "number" to row.getString(1)) else null
        }
      }
    }
  }
}
