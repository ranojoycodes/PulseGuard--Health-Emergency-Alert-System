package com.pulseguard.phone.logic

import android.content.Intent
import android.net.Uri
import com.pulseguard.phone.model.AlertStatus
import com.pulseguard.phone.model.EmergencyAlertRecord
import com.pulseguard.phone.model.EmergencyContact
import com.pulseguard.phone.model.GeoLocation
import com.pulseguard.phone.model.HealthProfile
import com.pulseguard.phone.model.RegisteredClinic
import com.pulseguard.phone.model.VitalReading
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import kotlin.math.atan2
import kotlin.math.cos
import kotlin.math.pow
import kotlin.math.sin
import kotlin.math.sqrt

data class EmergencyUiState(
    val status: AlertStatus? = null,
    val countdownSecondsLeft: Int = 0,
    val triggerReason: String = "",
    val activeAlert: EmergencyAlertRecord? = null,
    val prefilledSmsBody: String = "",
    val promptLocalEmergencyDial: Boolean = false
)

object EmergencyCoordinator {
    const val COUNTDOWN_DURATION_SECONDS = 30
    const val ESCALATION_TIMEOUT_MS = 120_000L

    fun formatVitalSummary(reading: VitalReading): String {
        val parts = mutableListOf<String>()
        reading.heartRateBpm?.let {
            parts.add("HR: $it bpm (${reading.activityState.label})")
        }
        reading.spo2Percent?.let { parts.add("SpO2: $it%") }
        if (reading.systolicMmHg != null && reading.diastolicMmHg != null) {
            parts.add("BP: ${reading.systolicMmHg}/${reading.diastolicMmHg} mmHg")
        }
        if (reading.fallDetected) {
            parts.add("Fall: Detected")
        }
        return if (parts.isEmpty()) "Manual SOS triggered" else parts.joinToString(" | ")
    }

    fun buildEmergencySmsBody(
        profile: HealthProfile,
        reason: String,
        reading: VitalReading,
        location: GeoLocation?,
        timestampMs: Long
    ): String {
        val formatter = SimpleDateFormat("yyyy-MM-dd HH:mm:ss", Locale.US)
        val formattedTime = formatter.format(Date(timestampMs))
        val name = profile.fullName.ifBlank { "PulseGuard User" }
        val vitals = formatVitalSummary(reading)
        val locationText = location?.toMapsUrl() ?: "Location unavailable"

        return buildString {
            append("PULSEGUARD EMERGENCY ALERT (Prototype)\n")
            append("Person: $name\n")
            append("Reason: $reason\n")
            append("Vitals: $vitals\n")
            append("Time: $formattedTime\n")
            append("Location: $locationText")
        }
    }

    fun createSmsIntent(contacts: List<EmergencyContact>, body: String): Intent {
        val recipients = contacts.mapNotNull { it.phoneNumber.trim().takeIf(String::isNotEmpty) }
            .joinToString(";")
        return Intent(Intent.ACTION_SENDTO).apply {
            data = Uri.parse("smsto:$recipients")
            putExtra("sms_body", body)
        }
    }

    fun createDialerIntent(emergencyNumber: String): Intent {
        val cleanNumber = emergencyNumber.ifBlank { "911" }
        return Intent(Intent.ACTION_DIAL).apply {
            data = Uri.parse("tel:$cleanNumber")
        }
    }

    fun rankNearestClinics(
        clinics: List<RegisteredClinic>,
        userLocation: GeoLocation?
    ): List<RegisteredClinic> {
        if (userLocation == null) return clinics
        return clinics.sortedBy { clinic ->
            distanceKm(
                userLocation.latitude,
                userLocation.longitude,
                clinic.latitude,
                clinic.longitude
            )
        }
    }

    fun shouldEscalate(alert: EmergencyAlertRecord, nowMs: Long): Boolean {
        return alert.status == AlertStatus.ACTIVE && nowMs >= alert.escalateAtMs
    }

    fun distanceKm(lat1: Double, lon1: Double, lat2: Double, lon2: Double): Double {
        val earthRadiusKm = 6371.0
        val dLat = Math.toRadians(lat2 - lat1)
        val dLon = Math.toRadians(lon2 - lon1)
        val a = sin(dLat / 2).pow(2.0) +
            cos(Math.toRadians(lat1)) * cos(Math.toRadians(lat2)) * sin(dLon / 2).pow(2.0)
        val c = 2 * atan2(sqrt(a), sqrt(1 - a))
        return earthRadiusKm * c
    }
}
