// Hides the app's screens from the recent-apps view and from screenshots while
// the App lock is on (spec: Privacy). Android's FLAG_SECURE does both: the
// recent-apps view shows a blank card instead of the last screen.
package expo.modules.securescreen

import android.view.WindowManager
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition

class SecureScreenModule : Module() {
  private var hidden = false

  private fun apply() {
    val activity = appContext.currentActivity ?: return
    activity.runOnUiThread {
      if (hidden) activity.window.addFlags(WindowManager.LayoutParams.FLAG_SECURE)
      else activity.window.clearFlags(WindowManager.LayoutParams.FLAG_SECURE)
    }
  }

  override fun definition() = ModuleDefinition {
    Name("SecureScreen")

    Function("setHidden") { on: Boolean ->
      hidden = on
      apply()
    }

    // A new window (the activity made again) starts without the flag.
    OnActivityEntersForeground { apply() }
  }
}
