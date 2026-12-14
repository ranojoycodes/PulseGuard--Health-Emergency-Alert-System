package com.pulseguard.wear.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.ToggleChip
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

@Composable
fun WearApp(
    heartRateBpm: Int?,
    isExercising: Boolean,
    simulatorMode: Boolean,
    lastTimestampMs: Long?,
    countdownSeconds: Int?,
    onToggleSimulator: (Boolean) -> Unit,
    onToggleExercise: (Boolean) -> Unit,
    onSimulateDangerHr: () -> Unit,
    onTriggerSos: () -> Unit,
    onCancelOk: () -> Unit
) {
    MaterialTheme {
        if (countdownSeconds != null) {
            Column(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color(0xFF991B1B))
                    .padding(16.dp),
                verticalArrangement = Arrangement.Center,
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                Text("ALERT", color = Color.White, fontWeight = FontWeight.Bold)
                Text("${countdownSeconds}s", color = Color.White, style = MaterialTheme.typography.display1)
                Spacer(Modifier.height(8.dp))
                Button(
                    onClick = onCancelOk,
                    colors = ButtonDefaults.buttonColors(backgroundColor = Color.White, contentColor = Color(0xFF991B1B)),
                    modifier = Modifier.fillMaxWidth()
                ) {
                    Text("I'm OK", fontWeight = FontWeight.Bold)
                }
            }
        } else {
            ScalingLazyColumn(
                modifier = Modifier
                    .fillMaxSize()
                    .background(Color.Black),
                horizontalAlignment = Alignment.CenterHorizontally
            ) {
                item {
                    Text(
                        text = "PulseGuard Watch",
                        style = MaterialTheme.typography.caption2,
                        color = Color(0xFF94A3B8)
                    )
                }
                item {
                    Text(
                        text = heartRateBpm?.let { "$it bpm" } ?: "-- bpm",
                        style = MaterialTheme.typography.display2,
                        color = Color.White,
                        fontWeight = FontWeight.Bold
                    )
                }
                item {
                    val timeStr = lastTimestampMs?.let {
                        SimpleDateFormat("HH:mm:ss", Locale.US).format(Date(it))
                    } ?: "Waiting..."
                    val src = if (simulatorMode) "Simulator" else "Health Services"
                    Text(
                        text = "$src · $timeStr",
                        style = MaterialTheme.typography.caption3,
                        color = Color(0xFF94A3B8),
                        textAlign = TextAlign.Center
                    )
                }
                item {
                    Chip(
                        onClick = onTriggerSos,
                        label = { Text("SOS EMERGENCY") },
                        colors = ChipDefaults.chipColors(backgroundColor = Color(0xFFDC2626)),
                        modifier = Modifier.fillMaxWidth()
                    )
                }
                item {
                    ToggleChip(
                        checked = isExercising,
                        onCheckedChange = onToggleExercise,
                        label = { Text("Exercising") },
                        toggleControl = {}
                    )
                }
                item {
                    ToggleChip(
                        checked = simulatorMode,
                        onCheckedChange = onToggleSimulator,
                        label = { Text("Watch Sim") },
                        toggleControl = {}
                    )
                }
                if (simulatorMode) {
                    item {
                        Chip(
                            onClick = onSimulateDangerHr,
                            label = { Text("Sim 148 bpm") },
                            colors = ChipDefaults.secondaryChipColors(),
                            modifier = Modifier.fillMaxWidth()
                        )
                    }
                }
            }
        }
    }
}
