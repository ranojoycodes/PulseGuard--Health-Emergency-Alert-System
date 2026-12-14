package com.pulseguard.phone

import android.app.Application
import com.google.firebase.FirebaseApp

class PulseGuardApplication : Application() {
    override fun onCreate() {
        super.onCreate()
        FirebaseApp.initializeApp(this)
    }
}
