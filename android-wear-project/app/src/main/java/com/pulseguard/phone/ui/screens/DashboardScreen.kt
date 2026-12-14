package com.pulseguard.phone.ui.screens

import androidx.compose.foundation.BorderStroke
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.Card
import androidx.compose.material3.CardDefaults
import androidx.compose.material3.FilterChip
import androidx.compose.material3.HorizontalDivider
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Switch
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import com.pulseguard.phone.logic.EmergencyCoordinator
import com.pulseguard.phone.model.AlertStatus
import com.pulseguard.phone.simulator.SimulatorScenario
import com.pulseguard.phone.ui.PulseGuardUiState
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun DashboardScreen(
    state: PulseGuardUiState,
    onToggleSimulator: (Boolean) -> Unit,
    onRunScenario: (SimulatorScenario) -> Unit,
    onSyncHealthConnect: () -> Unit,
    onManualSubmit: (hr: String, spo2: String, sys: String, dia: String, exercising: Boolean) -> Unit,
    onTriggerSos: () -> Unit,
    onCancelEmergency: () -> Unit,
    onResolveEmergency: () -> Unit
) {
    val context = LocalContext.current
    val reading = state.latestReading
    var manualHr by remember { mutableStateOf("74") }
    var manualSpo2 by remember { mutableStateOf("98") }
    var manualSys by remember { mutableStateOf("118") }
    var manualDia by remember { mutableStateOf("76") }
    var manualExercising by remember { mutableStateOf(false) }

    Box(modifier = Modifier.fillMaxSize()) {
        Column(
            modifier = Modifier
                .fillMaxSize()
                .verticalScroll(rememberScrollState())
                .padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(16.dp)
        ) {
            Text(
                text = "Prototype Notice: Student demo only — not a medical device.",
                style = MaterialTheme.typography.labelMedium,
                color = Color(0xFFB45309)
            )

            // Manual SOS Button
            Button(
                onClick = onTriggerSos,
                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                modifier = Modifier
                    .fillMaxWidth()
                    .height(54.dp)
            ) {
                Text("SOS EMERGENCY ALERT", fontWeight = FontWeight.Bold)
            }

            // Evaluation Banner
            Card(
                colors = CardDefaults.cardColors(
                    containerColor = if (state.pendingRecheckCount > 0) Color(0xFFFEF3C7) else Color.White
                ),
                border = BorderStroke(1.dp, Color(0xFFE2E8F0))
            ) {
                Column(Modifier.padding(14.dp)) {
                    Text("Detection Status", style = MaterialTheme.typography.labelMedium, color = Color(0xFF475569))
                    Spacer(Modifier.height(4.dp))
                    Text(state.evaluationBanner, style = MaterialTheme.typography.bodyMedium, fontWeight = FontWeight.Medium)
                }
            }

            // Live Vitals Card with Source + Timestamp
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, Color(0xFFE2E8F0))
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Text("Live Vitals", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)

                    VitalRow(
                        label = "Heart Rate",
                        value = reading?.heartRateBpm?.let { "$it bpm (${reading.activityState.label})" } ?: "--",
                        source = reading?.heartRateSource?.label ?: "Awaiting Watch / Simulator",
                        timestampMs = reading?.heartRateTimestampMs
                    )
                    HorizontalDivider()
                    VitalRow(
                        label = "Oxygen Saturation (SpO2)",
                        value = reading?.spo2Percent?.let { "$it%" } ?: "--",
                        source = reading?.spo2Source?.label ?: "Health Connect / Manual",
                        timestampMs = reading?.spo2TimestampMs
                    )
                    HorizontalDivider()
                    VitalRow(
                        label = "Blood Pressure",
                        value = if (reading?.systolicMmHg != null && reading.diastolicMmHg != null) {
                            "${reading.systolicMmHg}/${reading.diastolicMmHg} mmHg"
                        } else "--",
                        source = reading?.bpSource?.label ?: "Health Connect / Manual",
                        timestampMs = reading?.bpTimestampMs
                    )

                    OutlinedButton(onClick = onSyncHealthConnect, modifier = Modifier.fillMaxWidth()) {
                        Text("Read SpO2 & BP from Health Connect")
                    }
                }
            }

            // Simulator Mode Panel
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, Color(0xFFE2E8F0))
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                    Row(
                        modifier = Modifier.fillMaxWidth(),
                        horizontalArrangement = Arrangement.SpaceBetween,
                        verticalAlignment = Alignment.CenterVertically
                    ) {
                        Column {
                            Text("Simulator Mode", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                            Text("Test normal & dangerous readings without hardware", style = MaterialTheme.typography.bodySmall)
                        }
                        Switch(checked = state.simulatorEnabled, onCheckedChange = onToggleSimulator)
                    }

                    if (state.simulatorEnabled) {
                        FlowRow(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                            SimulatorScenario.entries.forEach { scenario ->
                                FilterChip(
                                    selected = false,
                                    onClick = { onRunScenario(scenario) },
                                    label = { Text(scenario.title) }
                                )
                            }
                        }
                    }
                }
            }

            // Manual SpO2 & BP Entry Card
            Card(
                colors = CardDefaults.cardColors(containerColor = Color.White),
                border = BorderStroke(1.dp, Color(0xFFE2E8F0))
            ) {
                Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                    Text("Manual Vital Entry", style = MaterialTheme.typography.titleMedium, fontWeight = FontWeight.Bold)
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = manualHr, onValueChange = { manualHr = it }, label = { Text("HR (bpm)") }, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = manualSpo2, onValueChange = { manualSpo2 = it }, label = { Text("SpO2 (%)") }, modifier = Modifier.weight(1f))
                    }
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                        OutlinedTextField(value = manualSys, onValueChange = { manualSys = it }, label = { Text("Sys BP") }, modifier = Modifier.weight(1f))
                        OutlinedTextField(value = manualDia, onValueChange = { manualDia = it }, label = { Text("Dia BP") }, modifier = Modifier.weight(1f))
                    }
                    Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween, modifier = Modifier.fillMaxWidth()) {
                        Text("Currently Exercising")
                        Switch(checked = manualExercising, onCheckedChange = { manualExercising = it })
                    }
                    Button(
                        onClick = { onManualSubmit(manualHr, manualSpo2, manualSys, manualDia, manualExercising) },
                        modifier = Modifier.fillMaxWidth()
                    ) {
                        Text("Submit Manual Reading")
                    }
                }
            }

            // Active Dispatched Alert Card
            val activeAlert = state.emergency.activeAlert
            if (activeAlert != null && state.emergency.status != AlertStatus.COUNTDOWN) {
                Card(
                    colors = CardDefaults.cardColors(containerColor = Color(0xFFFEF2F2)),
                    border = BorderStroke(1.dp, Color(0xFFFCA5A5))
                ) {
                    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                        Text(
                            text = "Emergency Alert: ${activeAlert.status.name}",
                            style = MaterialTheme.typography.titleMedium,
                            color = Color(0xFF991B1B),
                            fontWeight = FontWeight.Bold
                        )
                        Text(activeAlert.triggerReason)
                        if (!activeAlert.respondingClinicName.isNullOrBlank()) {
                            Text(
                                text = "Responding Clinic: ${activeAlert.respondingClinicName}",
                                fontWeight = FontWeight.Bold,
                                color = Color(0xFF166534)
                            )
                        }
                        if (state.emergency.prefilledSmsBody.isNotBlank()) {
                            Button(
                                onClick = {
                                    context.startActivity(
                                        EmergencyCoordinator.createSmsIntent(state.contacts, state.emergency.prefilledSmsBody)
                                    )
                                },
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("Open Pre-filled SMS to Emergency Contacts")
                            }
                        }
                        if (state.emergency.promptLocalEmergencyDial) {
                            Button(
                                onClick = {
                                    context.startActivity(
                                        EmergencyCoordinator.createDialerIntent(state.profile.emergencyNumber)
                                    )
                                },
                                colors = ButtonDefaults.buttonColors(containerColor = Color(0xFFDC2626)),
                                modifier = Modifier.fillMaxWidth()
                            ) {
                                Text("No Clinic Accepted in 2m — Open Emergency Dialer (${state.profile.emergencyNumber})")
                            }
                        }
                        OutlinedButton(onClick = onResolveEmergency, modifier = Modifier.fillMaxWidth()) {
                            Text("Mark Alert Resolved")
                        }
                    }
                }
            }
        }

        // Full-Screen 30-Second Countdown Overlay
        if (state.emergency.status == AlertStatus.COUNTDOWN) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF991B1B))
                    .padding(24.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("DANGER DETECTED", color = Color.White, style = MaterialTheme.typography.headlineMedium, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(12.dp))
                Text("${state.emergency.countdownSecondsLeft}s", color = Color.White, style = MaterialTheme.typography.displayLarge, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(12.dp))
                Text(state.emergency.triggerReason, color = Color(0xFFFEE2E2))
                Spacer(Modifier.height(28.dp))
                Button(
                    onClick = onCancelEmergency,
                    colors = ButtonDefaults.buttonColors(containerColor = Color.White, contentColor = Color(0xFF991B1B)),
                    modifier = Modifier
                        .fillMaxWidth()
                        .height(64.dp)
                ) {
                    Text("I'M OK — CANCEL ALERT", fontWeight = FontWeight.Bold)
                }
            }
        }
    }
}

@Composable
private fun VitalRow(label: String, value: String, source: String, timestampMs: Long?) {
    val formattedTime = timestampMs?.let {
        SimpleDateFormat("HH:mm:ss", Locale.US).format(Date(it))
    } ?: "No timestamp"
    Column {
        Row(modifier = Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.SpaceBetween) {
            Text(label, fontWeight = FontWeight.Medium)
            Text(value, fontWeight = FontWeight.Bold)
        }
        Text("$source · $formattedTime", style = MaterialTheme.typography.bodySmall, color = Color(0xFF64748B))
    }
}
