package com.pulseguard.phone.model

enum class DataSource(val label: String) {
    WEAR_OS_HEALTH_SERVICES("Wear OS Health Services"),
    HEALTH_CONNECT("Health Connect"),
    MANUAL_ENTRY("Manual Entry"),
    SIMULATOR("Simulator Mode")
}

enum class ActivityState(val label: String) {
    RESTING("Resting"),
    EXERCISING("Exercising")
}

enum class VitalType {
    HEART_RATE,
    SPO2,
    BLOOD_PRESSURE,
    FALL
}

data class VitalReading(
    val id: String = "",
    val heartRateBpm: Int? = null,
    val heartRateSource: DataSource? = null,
    val heartRateTimestampMs: Long? = null,
    val activityState: ActivityState = ActivityState.RESTING,
    val spo2Percent: Int? = null,
    val spo2Source: DataSource? = null,
    val spo2TimestampMs: Long? = null,
    val systolicMmHg: Int? = null,
    val diastolicMmHg: Int? = null,
    val bpSource: DataSource? = null,
    val bpTimestampMs: Long? = null,
    val fallDetected: Boolean = false,
    val fallSource: DataSource? = null,
    val recordedAtMs: Long = System.currentTimeMillis()
)

data class ThresholdConfig(
    val restingHrMin: Int = 40,
    val restingHrMax: Int = 130,
    val spo2Min: Int = 90,
    val bpSystolicMax: Int = 180,
    val bpDiastolicMax: Int = 120,
    val bpSystolicMin: Int = 90,
    val requiredConsecutiveAbnormal: Int = 2
)

data class HealthProfile(
    val fullName: String = "",
    val age: Int = 25,
    val bloodGroup: String = "O+",
    val medicalConditions: String = "",
    val medications: String = "",
    val emergencyNumber: String = "911"
)

data class EmergencyContact(
    val id: String = "",
    val name: String = "",
    val relationship: String = "",
    val phoneNumber: String = ""
)

data class GeoLocation(
    val latitude: Double,
    val longitude: Double
) {
    fun toMapsUrl(): String = "https://maps.google.com/?q=$latitude,$longitude"
}

data class RegisteredClinic(
    val id: String,
    val name: String,
    val address: String,
    val phone: String,
    val latitude: Double,
    val longitude: Double
)

enum class AlertStatus {
    COUNTDOWN,
    ACTIVE,
    ACCEPTED,
    ESCALATED,
    RESOLVED,
    CANCELLED
}

data class EmergencyAlertRecord(
    val id: String,
    val patientUid: String,
    val patientName: String,
    val triggerReason: String,
    val summaryVitals: String,
    val location: GeoLocation?,
    val status: AlertStatus,
    val assignedClinicIds: List<String>,
    val escalatedClinicIds: List<String> = emptyList(),
    val respondingClinicName: String? = null,
    val createdAtMs: Long,
    val escalateAtMs: Long,
    val resolvedAtMs: Long? = null
)

data class ConsentState(
    val prototypeDisclaimerAccepted: Boolean = false,
    val healthDataConsentGranted: Boolean = false,
    val locationConsentGranted: Boolean = false,
    val consentedAtMs: Long? = null
) {
    val isReadyForMonitoring: Boolean
        get() = prototypeDisclaimerAccepted && healthDataConsentGranted && locationConsentGranted
}
