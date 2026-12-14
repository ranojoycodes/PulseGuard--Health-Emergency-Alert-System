package com.pulseguard.phone.data

import com.google.firebase.Timestamp
import com.google.firebase.auth.FirebaseAuth
import com.google.firebase.auth.GoogleAuthProvider
import com.google.firebase.firestore.FieldValue
import com.google.firebase.firestore.FirebaseFirestore
import com.google.firebase.firestore.ListenerRegistration
import com.google.firebase.firestore.Query
import com.google.firebase.firestore.SetOptions
import com.pulseguard.phone.model.AlertStatus
import com.pulseguard.phone.model.ConsentState
import com.pulseguard.phone.model.EmergencyAlertRecord
import com.pulseguard.phone.model.EmergencyContact
import com.pulseguard.phone.model.GeoLocation
import com.pulseguard.phone.model.HealthProfile
import com.pulseguard.phone.model.RegisteredClinic
import com.pulseguard.phone.model.ThresholdConfig
import com.pulseguard.phone.model.VitalReading
import kotlinx.coroutines.tasks.await
import java.util.Date

class FirebaseRepository(
    private val auth: FirebaseAuth = FirebaseAuth.getInstance(),
    private val db: FirebaseFirestore = FirebaseFirestore.getInstance()
) {
    fun currentUid(): String? = auth.currentUser?.uid
    fun currentEmail(): String? = auth.currentUser?.email

    suspend fun signInWithEmail(email: String, password: String) {
        auth.signInWithEmailAndPassword(email.trim(), password).await()
        ensureUserRootDocument()
    }

    suspend fun signUpWithEmail(email: String, password: String, fullName: String) {
        auth.createUserWithEmailAndPassword(email.trim(), password).await()
        ensureUserRootDocument(fullName)
    }

    suspend fun signInWithGoogleIdToken(idToken: String) {
        val credential = GoogleAuthProvider.getCredential(idToken, null)
        auth.signInWithCredential(credential).await()
        ensureUserRootDocument()
    }

    fun signOut() {
        auth.signOut()
    }

    private suspend fun ensureUserRootDocument(fullName: String? = null) {
        val user = auth.currentUser ?: return
        val docRef = db.collection("users").document(user.uid)
        val snap = docRef.get().await()
        if (!snap.exists()) {
            docRef.set(
                mapOf(
                    "uid" to user.uid,
                    "email" to (user.email ?: ""),
                    "displayName" to (fullName ?: user.displayName ?: "PulseGuard Patient"),
                    "role" to "patient",
                    "createdAt" to FieldValue.serverTimestamp(),
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
        }
    }

    suspend fun saveFcmToken(token: String) {
        val uid = currentUid() ?: return
        db.collection("users").document(uid).set(
            mapOf("fcmToken" to token, "updatedAt" to FieldValue.serverTimestamp()),
            SetOptions.merge()
        ).await()
    }

    suspend fun saveConsent(consent: ConsentState) {
        val uid = currentUid() ?: return
        db.collection("users").document(uid).set(
            mapOf(
                "prototypeDisclaimerAccepted" to consent.prototypeDisclaimerAccepted,
                "healthDataConsentGranted" to consent.healthDataConsentGranted,
                "locationConsentGranted" to consent.locationConsentGranted,
                "consentedAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            ),
            SetOptions.merge()
        ).await()
    }

    suspend fun saveHealthProfile(profile: HealthProfile, thresholds: ThresholdConfig) {
        val uid = currentUid() ?: return
        db.collection("users").document(uid).collection("profile").document("medical")
            .set(
                mapOf(
                    "ownerUid" to uid,
                    "fullName" to profile.fullName,
                    "age" to profile.age,
                    "bloodGroup" to profile.bloodGroup,
                    "medicalConditions" to profile.medicalConditions,
                    "medications" to profile.medications,
                    "emergencyNumber" to profile.emergencyNumber,
                    "restingHrMin" to thresholds.restingHrMin,
                    "restingHrMax" to thresholds.restingHrMax,
                    "spo2Min" to thresholds.spo2Min,
                    "bpSystolicMax" to thresholds.bpSystolicMax,
                    "bpDiastolicMax" to thresholds.bpDiastolicMax,
                    "bpSystolicMin" to thresholds.bpSystolicMin,
                    "requiredConsecutiveAbnormal" to thresholds.requiredConsecutiveAbnormal,
                    "updatedAt" to FieldValue.serverTimestamp()
                )
            ).await()
    }

    suspend fun saveEmergencyContact(contact: EmergencyContact) {
        val uid = currentUid() ?: return
        val docRef = if (contact.id.isBlank()) {
            db.collection("users").document(uid).collection("contacts").document()
        } else {
            db.collection("users").document(uid).collection("contacts").document(contact.id)
        }
        docRef.set(
            mapOf(
                "ownerUid" to uid,
                "name" to contact.name,
                "relationship" to contact.relationship,
                "phoneNumber" to contact.phoneNumber,
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun deleteEmergencyContact(contactId: String) {
        val uid = currentUid() ?: return
        db.collection("users").document(uid).collection("contacts").document(contactId).delete().await()
    }

    suspend fun logVitalReading(reading: VitalReading) {
        val uid = currentUid() ?: return
        db.collection("users").document(uid).collection("readings").add(
            mapOf(
                "ownerUid" to uid,
                "heartRateBpm" to reading.heartRateBpm,
                "heartRateSource" to reading.heartRateSource?.name,
                "activityState" to reading.activityState.name,
                "spo2Percent" to reading.spo2Percent,
                "spo2Source" to reading.spo2Source?.name,
                "systolicMmHg" to reading.systolicMmHg,
                "diastolicMmHg" to reading.diastolicMmHg,
                "bpSource" to reading.bpSource?.name,
                "fallDetected" to reading.fallDetected,
                "recordedAtMs" to reading.recordedAtMs,
                "createdAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun fetchRegisteredClinics(): List<RegisteredClinic> {
        val snapshot = db.collection("clinics").limit(25).get().await()
        return snapshot.documents.mapNotNull { doc ->
            RegisteredClinic(
                id = doc.id,
                name = doc.getString("name") ?: return@mapNotNull null,
                address = doc.getString("address") ?: "",
                phone = doc.getString("phone") ?: "",
                latitude = doc.getDouble("latitude") ?: 0.0,
                longitude = doc.getDouble("longitude") ?: 0.0
            )
        }
    }

    suspend fun createEmergencyAlert(
        profile: HealthProfile,
        reason: String,
        summaryVitals: String,
        location: GeoLocation?,
        assignedClinicIds: List<String>,
        escalateAtMs: Long
    ): String {
        val uid = currentUid() ?: throw IllegalStateException("Not authenticated")
        val docRef = db.collection("alerts").document()
        docRef.set(
            mapOf(
                "patientUid" to uid,
                "patientName" to profile.fullName.ifBlank { "PulseGuard User" },
                "medicalSnapshot" to mapOf(
                    "age" to profile.age,
                    "bloodGroup" to profile.bloodGroup,
                    "conditions" to profile.medicalConditions,
                    "medications" to profile.medications
                ),
                "triggerReason" to reason,
                "summaryVitals" to summaryVitals,
                "latitude" to (location?.latitude ?: 0.0),
                "longitude" to (location?.longitude ?: 0.0),
                "mapsUrl" to (location?.toMapsUrl() ?: ""),
                "status" to "active",
                "assignedClinicIds" to assignedClinicIds,
                "escalatedClinicIds" to emptyList<String>(),
                "escalateAt" to Timestamp(Date(escalateAtMs)),
                "createdAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
        return docRef.id
    }

    suspend fun escalateAlert(alertId: String, expandedClinicIds: List<String>) {
        db.collection("alerts").document(alertId).update(
            mapOf(
                "status" to "escalated",
                "escalatedClinicIds" to expandedClinicIds,
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    suspend fun resolveAlert(alertId: String) {
        db.collection("alerts").document(alertId).update(
            mapOf(
                "status" to "resolved",
                "resolvedAt" to FieldValue.serverTimestamp(),
                "updatedAt" to FieldValue.serverTimestamp()
            )
        ).await()
    }

    fun observePatientAlerts(onUpdate: (List<EmergencyAlertRecord>) -> Unit): ListenerRegistration? {
        val uid = currentUid() ?: return null
        return db.collection("alerts")
            .whereEqualTo("patientUid", uid)
            .orderBy("createdAt", Query.Direction.DESCENDING)
            .limit(20)
            .addSnapshotListener { snap, _ ->
                if (snap == null) return@addSnapshotListener
                val list = snap.documents.map { doc ->
                    val statusStr = (doc.getString("status") ?: "active").uppercase()
                    val status = runCatching { AlertStatus.valueOf(statusStr) }.getOrDefault(AlertStatus.ACTIVE)
                    val lat = doc.getDouble("latitude")
                    val lng = doc.getDouble("longitude")
                    EmergencyAlertRecord(
                        id = doc.id,
                        patientUid = doc.getString("patientUid") ?: "",
                        patientName = doc.getString("patientName") ?: "",
                        triggerReason = doc.getString("triggerReason") ?: "",
                        summaryVitals = doc.getString("summaryVitals") ?: "",
                        location = if (lat != null && lng != null && (lat != 0.0 || lng != 0.0)) GeoLocation(lat, lng) else null,
                        status = status,
                        assignedClinicIds = (doc.get("assignedClinicIds") as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
                        escalatedClinicIds = (doc.get("escalatedClinicIds") as? List<*>)?.mapNotNull { it as? String } ?: emptyList(),
                        respondingClinicName = doc.getString("respondingClinicName"),
                        createdAtMs = doc.getTimestamp("createdAt")?.toDate()?.time ?: System.currentTimeMillis(),
                        escalateAtMs = doc.getTimestamp("escalateAt")?.toDate()?.time ?: (System.currentTimeMillis() + 120_000L),
                        resolvedAtMs = doc.getTimestamp("resolvedAt")?.toDate()?.time
                    )
                }
                onUpdate(list)
            }
    }
}
