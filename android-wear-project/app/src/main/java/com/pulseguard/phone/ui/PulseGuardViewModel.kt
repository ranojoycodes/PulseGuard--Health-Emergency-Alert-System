package com.pulseguard.phone.ui

import android.app.Application
import android.content.Context
import android.media.AudioManager
import android.media.ToneGenerator
import android.os.Build
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager
import androidx.lifecycle.AndroidViewModel
import androidx.lifecycle.viewModelScope
import com.pulseguard.phone.data.FirebaseRepository
import com.pulseguard.phone.data.HealthConnectManager
import com.pulseguard.phone.data.WatchEventBus
import com.pulseguard.phone.logic.DangerDetector
import com.pulseguard.phone.logic.EmergencyCoordinator
import com.pulseguard.phone.logic.EmergencyUiState
import com.pulseguard.phone.logic.EvaluationOutcome
import com.pulseguard.phone.model.ActivityState
import com.pulseguard.phone.model.AlertStatus
import com.pulseguard.phone.model.ConsentState
import com.pulseguard.phone.model.DataSource
import com.pulseguard.phone.model.EmergencyAlertRecord
import com.pulseguard.phone.model.EmergencyContact
import com.pulseguard.phone.model.GeoLocation
import com.pulseguard.phone.model.HealthProfile
import com.pulseguard.phone.model.RegisteredClinic
import com.pulseguard.phone.model.ThresholdConfig
import com.pulseguard.phone.model.VitalReading
import com.pulseguard.phone.simulator.SimulatorScenario
import com.pulseguard.phone.simulator.VitalSimulatorEngine
import kotlinx.coroutines.Job
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.StateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.flow.update
import kotlinx.coroutines.launch

data class PulseGuardUiState(
    val isSignedIn: Boolean = false,
    val userEmail: String? = null,
    val authError: String? = null,
    val consent: ConsentState = ConsentState(),
    val simulatorEnabled: Boolean = true,
    val profile: HealthProfile = HealthProfile(fullName = "Student Demo User"),
    val thresholds: ThresholdConfig = ThresholdConfig(),
    val contacts: List<EmergencyContact> = listOf(
        EmergencyContact("demo-1", "Alex Rivera", "Parent", "+15550192834")
    ),
    val latestReading: VitalReading? = null,
    val readingHistory: List<VitalReading> = emptyList(),
    val evaluationBanner: String = "Monitoring ready — awaiting first vital reading",
    val pendingRecheckCount: Int = 0,
    val emergency: EmergencyUiState = EmergencyUiState(),
    val alertHistory: List<EmergencyAlertRecord> = emptyList(),
    val clinics: List<RegisteredClinic> = defaultDemoClinics(),
    val currentLocation: GeoLocation = GeoLocation(37.7749, -122.4194),
    val statusMessage: String? = null
)

private fun defaultDemoClinics() = listOf(
    RegisteredClinic("clinic-metro", "Metro Urgent Care Clinic", "420 Market St", "+15552010011", 37.7790, -122.4140),
    RegisteredClinic("clinic-bayview", "Bayview Community Health", "810 Mission St", "+15552010022", 37.7845, -122.4045),
    RegisteredClinic("clinic-westside", "Westside Medical Center", "1950 Sunset Blvd", "+15552010033", 37.7590, -122.4950)
)

class PulseGuardViewModel(application: Application) : AndroidViewModel(application) {
    private val repo = FirebaseRepository()
    private val healthConnect = HealthConnectManager(application)
    private val simulator = VitalSimulatorEngine()
    private val detector = DangerDetector()

    private val _uiState = MutableStateFlow(
        PulseGuardUiState(
            isSignedIn = repo.currentUid() != null,
            userEmail = repo.currentEmail()
        )
    )
    val uiState: StateFlow<PulseGuardUiState> = _uiState.asStateFlow()

    private var countdownJob: Job? = null
    private var escalationJob: Job? = null

    init {
        observeWatchEvents()
        if (repo.currentUid() != null) {
            subscribeAlerts()
        }
    }

    private fun observeWatchEvents() {
        viewModelScope.launch {
            WatchEventBus.vitals.collect { payload ->
                if (!_uiState.value.consent.isReadyForMonitoring) return@collect
                val current = _uiState.value.latestReading ?: VitalReading()
                val merged = current.copy(
                    heartRateBpm = payload.heartRateBpm ?: current.heartRateBpm,
                    heartRateSource = DataSource.WEAR_OS_HEALTH_SERVICES,
                    heartRateTimestampMs = payload.timestampMs,
                    activityState = if (payload.isExercising) ActivityState.EXERCISING else ActivityState.RESTING,
                    fallDetected = payload.fallDetected,
                    fallSource = if (payload.fallDetected) DataSource.WEAR_OS_HEALTH_SERVICES else null,
                    recordedAtMs = payload.timestampMs
                )
                ingestReading(merged)
            }
        }
        viewModelScope.launch {
            WatchEventBus.sosEvents.collect {
                triggerManualSos("Wear OS Watch SOS button pressed")
            }
        }
        viewModelScope.launch {
            WatchEventBus.okCancelledEvents.collect {
                cancelEmergencyCountdown()
            }
        }
    }

    fun signInWithEmail(email: String, password: String) {
        viewModelScope.launch {
            runCatching { repo.signInWithEmail(email, password) }
                .onSuccess {
                    _uiState.update { it.copy(isSignedIn = true, userEmail = email, authError = null) }
                    subscribeAlerts()
                }
                .onFailure { e ->
                    _uiState.update { it.copy(authError = e.message ?: "Sign-in failed") }
                }
        }
    }

    fun signUpWithEmail(email: String, password: String, fullName: String) {
        viewModelScope.launch {
            runCatching { repo.signUpWithEmail(email, password, fullName) }
                .onSuccess {
                    _uiState.update {
                        it.copy(
                            isSignedIn = true,
                            userEmail = email,
                            profile = it.profile.copy(fullName = fullName),
                            authError = null
                        )
                    }
                    subscribeAlerts()
                }
                .onFailure { e ->
                    _uiState.update { it.copy(authError = e.message ?: "Sign-up failed") }
                }
        }
    }

    fun signInWithGoogleToken(idToken: String) {
        viewModelScope.launch {
            runCatching { repo.signInWithGoogleIdToken(idToken) }
                .onSuccess {
                    _uiState.update { it.copy(isSignedIn = true, userEmail = repo.currentEmail(), authError = null) }
                    subscribeAlerts()
                }
                .onFailure { e ->
                    _uiState.update { it.copy(authError = e.message ?: "Google Sign-In failed") }
                }
        }
    }

    fun signOut() {
        repo.signOut()
        _uiState.update { PulseGuardUiState() }
    }

    fun grantConsent(disclaimer: Boolean, healthData: Boolean, location: Boolean) {
        val next = ConsentState(
            prototypeDisclaimerAccepted = disclaimer,
            healthDataConsentGranted = healthData,
            locationConsentGranted = location,
            consentedAtMs = System.currentTimeMillis()
        )
        _uiState.update { it.copy(consent = next) }
        viewModelScope.launch {
            runCatching { repo.saveConsent(next) }
        }
    }

    fun toggleSimulator(enabled: Boolean) {
        _uiState.update { it.copy(simulatorEnabled = enabled) }
    }

    fun runSimulatorScenario(scenario: SimulatorScenario) {
        if (!_uiState.value.consent.isReadyForMonitoring) return
        val reading = simulator.generateReading(scenario)
        ingestReading(reading)
    }

    fun submitManualVitals(
        hrText: String,
        spo2Text: String,
        sysText: String,
        diaText: String,
        exercising: Boolean
    ) {
        if (!_uiState.value.consent.isReadyForMonitoring) return
        val now = System.currentTimeMillis()
        val hr = hrText.toIntOrNull()
        val spo2 = spo2Text.toIntOrNull()
        val sys = sysText.toIntOrNull()
        val dia = diaText.toIntOrNull()

        val reading = VitalReading(
            heartRateBpm = hr,
            heartRateSource = if (hr != null) DataSource.MANUAL_ENTRY else null,
            heartRateTimestampMs = if (hr != null) now else null,
            activityState = if (exercising) ActivityState.EXERCISING else ActivityState.RESTING,
            spo2Percent = spo2,
            spo2Source = if (spo2 != null) DataSource.MANUAL_ENTRY else null,
            spo2TimestampMs = if (spo2 != null) now else null,
            systolicMmHg = sys,
            diastolicMmHg = dia,
            bpSource = if (sys != null && dia != null) DataSource.MANUAL_ENTRY else null,
            bpTimestampMs = if (sys != null && dia != null) now else null,
            recordedAtMs = now
        )
        ingestReading(reading)
    }

    fun syncHealthConnect() {
        viewModelScope.launch {
            val hcReading = healthConnect.readLatestSpO2AndBloodPressure()
            if (hcReading != null) {
                val base = _uiState.value.latestReading ?: VitalReading()
                ingestReading(
                    base.copy(
                        spo2Percent = hcReading.spo2Percent ?: base.spo2Percent,
                        spo2Source = hcReading.spo2Source ?: base.spo2Source,
                        spo2TimestampMs = hcReading.spo2TimestampMs ?: base.spo2TimestampMs,
                        systolicMmHg = hcReading.systolicMmHg ?: base.systolicMmHg,
                        diastolicMmHg = hcReading.diastolicMmHg ?: base.diastolicMmHg,
                        bpSource = hcReading.bpSource ?: base.bpSource,
                        bpTimestampMs = hcReading.bpTimestampMs ?: base.bpTimestampMs,
                        recordedAtMs = System.currentTimeMillis()
                    )
                )
            } else {
                _uiState.update {
                    it.copy(statusMessage = "Health Connect unavailable or no recent SpO2/BP records found")
                }
            }
        }
    }

    private fun ingestReading(reading: VitalReading) {
        val outcome = detector.evaluate(reading, _uiState.value.thresholds)
        val banner = when (outcome) {
            is EvaluationOutcome.Normal -> outcome.note ?: "Vitals within configured thresholds"
            is EvaluationOutcome.PendingRecheck ->
                "Abnormal reading detected (${outcome.consecutiveCount}/${outcome.requiredCount}) — rechecking to prevent false alarm: ${outcome.reasons.joinToString("; ")}"
            is EvaluationOutcome.DangerConfirmed ->
                "DANGER CONFIRMED: ${outcome.reasons.joinToString("; ")}"
        }

        _uiState.update { state ->
            state.copy(
                latestReading = reading,
                readingHistory = (listOf(reading) + state.readingHistory).take(50),
                evaluationBanner = banner,
                pendingRecheckCount = if (outcome is EvaluationOutcome.PendingRecheck) outcome.consecutiveCount else 0
            )
        }

        viewModelScope.launch {
            runCatching { repo.logVitalReading(reading) }
        }

        if (outcome is EvaluationOutcome.DangerConfirmed &&
            _uiState.value.emergency.status == null
        ) {
            startEmergencyCountdown(outcome.reasons.joinToString("; "), reading)
        }
    }

    fun triggerManualSos(reason: String = "Manual SOS triggered by user") {
        val reading = _uiState.value.latestReading ?: VitalReading(recordedAtMs = System.currentTimeMillis())
        startEmergencyCountdown(reason, reading)
    }

    private fun startEmergencyCountdown(reason: String, reading: VitalReading) {
        countdownJob?.cancel()
        triggerAlarmFeedback()

        _uiState.update {
            it.copy(
                emergency = EmergencyUiState(
                    status = AlertStatus.COUNTDOWN,
                    countdownSecondsLeft = EmergencyCoordinator.COUNTDOWN_DURATION_SECONDS,
                    triggerReason = reason
                )
            )
        }

        countdownJob = viewModelScope.launch {
            for (sec in EmergencyCoordinator.COUNTDOWN_DURATION_SECONDS downTo 1) {
                _uiState.update { state ->
                    state.copy(emergency = state.emergency.copy(countdownSecondsLeft = sec))
                }
                delay(1000L)
            }
            dispatchEmergencyAlert(reason, reading)
        }
    }

    fun cancelEmergencyCountdown() {
        countdownJob?.cancel()
        detector.reset()
        _uiState.update {
            it.copy(
                emergency = EmergencyUiState(),
                statusMessage = "Alert cancelled — glad you are OK"
            )
        }
    }

    private fun dispatchEmergencyAlert(reason: String, reading: VitalReading) {
        val state = _uiState.value
        val now = System.currentTimeMillis()
        val escalateAt = now + EmergencyCoordinator.ESCALATION_TIMEOUT_MS
        val rankedClinics = EmergencyCoordinator.rankNearestClinics(state.clinics, state.currentLocation)
        val primaryClinicIds = rankedClinics.take(1).map { it.id }
        val smsBody = EmergencyCoordinator.buildEmergencySmsBody(
            profile = state.profile,
            reason = reason,
            reading = reading,
            location = state.currentLocation,
            timestampMs = now
        )
        val summaryVitals = EmergencyCoordinator.formatVitalSummary(reading)

        viewModelScope.launch {
            val alertId = runCatching {
                repo.createEmergencyAlert(
                    profile = state.profile,
                    reason = reason,
                    summaryVitals = summaryVitals,
                    location = state.currentLocation,
                    assignedClinicIds = primaryClinicIds,
                    escalateAtMs = escalateAt
                )
            }.getOrElse { "local-${now}" }

            val alertRecord = EmergencyAlertRecord(
                id = alertId,
                patientUid = repo.currentUid() ?: "local",
                patientName = state.profile.fullName,
                triggerReason = reason,
                summaryVitals = summaryVitals,
                location = state.currentLocation,
                status = AlertStatus.ACTIVE,
                assignedClinicIds = primaryClinicIds,
                createdAtMs = now,
                escalateAtMs = escalateAt
            )

            _uiState.update {
                it.copy(
                    emergency = EmergencyUiState(
                        status = AlertStatus.ACTIVE,
                        triggerReason = reason,
                        activeAlert = alertRecord,
                        prefilledSmsBody = smsBody
                    ),
                    alertHistory = listOf(alertRecord) + it.alertHistory
                )
            }

            startEscalationTimer(alertId, rankedClinics.map { it.id })
        }
    }

    private fun startEscalationTimer(alertId: String, allClinicIds: List<String>) {
        escalationJob?.cancel()
        escalationJob = viewModelScope.launch {
            delay(EmergencyCoordinator.ESCALATION_TIMEOUT_MS)
            val currentAlert = _uiState.value.emergency.activeAlert
            if (currentAlert != null && currentAlert.id == alertId && currentAlert.status == AlertStatus.ACTIVE) {
                runCatching { repo.escalateAlert(alertId, allClinicIds) }
                _uiState.update { state ->
                    state.copy(
                        emergency = state.emergency.copy(
                            status = AlertStatus.ESCALATED,
                            promptLocalEmergencyDial = true,
                            activeAlert = currentAlert.copy(
                                status = AlertStatus.ESCALATED,
                                escalatedClinicIds = allClinicIds
                            )
                        )
                    )
                }
            }
        }
    }

    fun resolveActiveEmergency() {
        escalationJob?.cancel()
        val activeId = _uiState.value.emergency.activeAlert?.id
        if (activeId != null && !activeId.startsWith("local-")) {
            viewModelScope.launch {
                runCatching { repo.resolveAlert(activeId) }
            }
        }
        _uiState.update { it.copy(emergency = EmergencyUiState()) }
    }

    fun updateProfileAndThresholds(profile: HealthProfile, thresholds: ThresholdConfig) {
        _uiState.update { it.copy(profile = profile, thresholds = thresholds, statusMessage = "Health profile & thresholds saved") }
        viewModelScope.launch {
            runCatching { repo.saveHealthProfile(profile, thresholds) }
        }
    }

    fun addEmergencyContact(name: String, relationship: String, phone: String) {
        val contact = EmergencyContact(
            id = "c-${System.currentTimeMillis()}",
            name = name.trim(),
            relationship = relationship.trim(),
            phoneNumber = phone.trim()
        )
        _uiState.update { it.copy(contacts = it.contacts + contact) }
        viewModelScope.launch {
            runCatching { repo.saveEmergencyContact(contact) }
        }
    }

    fun deleteEmergencyContact(contactId: String) {
        _uiState.update { it.copy(contacts = it.contacts.filterNot { c -> c.id == contactId }) }
        viewModelScope.launch {
            runCatching { repo.deleteEmergencyContact(contactId) }
        }
    }

    private fun subscribeAlerts() {
        repo.observePatientAlerts { alerts ->
            _uiState.update { state ->
                val currentActive = state.emergency.activeAlert
                val updatedActive = if (currentActive != null) {
                    alerts.firstOrNull { it.id == currentActive.id } ?: currentActive
                } else null
                state.copy(
                    alertHistory = alerts,
                    emergency = if (updatedActive != null) {
                        state.emergency.copy(
                            status = updatedActive.status,
                            activeAlert = updatedActive
                        )
                    } else state.emergency
                )
            }
        }
    }

    private fun triggerAlarmFeedback() {
        val ctx = getApplication<Application>()
        runCatching {
            val toneGen = ToneGenerator(AudioManager.STREAM_ALARM, 90)
            toneGen.startTone(ToneGenerator.TONE_CDMA_ALERT_CALL_GUARD, 1200)
        }
        runCatching {
            val vibrator = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                (ctx.getSystemService(Context.VIBRATOR_MANAGER_SERVICE) as VibratorManager).defaultVibrator
            } else {
                @Suppress("DEPRECATION")
                ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator
            }
            vibrator.vibrate(VibrationEffect.createWaveform(longArrayOf(0, 400, 250, 400), -1))
        }
    }
}
