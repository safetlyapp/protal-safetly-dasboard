import { io, type Socket } from 'socket.io-client';
import { type DeviceTelemetry, type MonitoringDevice } from './monitoring-api';

export type MonitoringLocation = { deviceId: string; latitude: number; longitude: number; accuracy: number | null; speed: number | null; recordedAt: string };
export type WebRtcPayload = { deviceId: string; sdp?: string; type?: string; candidate?: RTCIceCandidateInit };
export type WebRtcStatusPayload = { deviceId: string; stage?: string; detail?: string };
export type DeviceTelemetryEvent = { deviceId: string; deviceName?: string; telemetry: DeviceTelemetry; lastSeen: string };

const API_URL = (process.env.NEXT_PUBLIC_BACKEND_URL ?? 'http://localhost:4000').replace(/\/$/, '');

export function createMonitoringSocket(token: string, callbacks: {
  onLocation: (update: MonitoringLocation) => void;
  onPolicy: (payload: { deviceId: string; policy: Partial<MonitoringDevice['policy']> }) => void;
  onDeviceStatus?: (payload: { deviceId: string; isOnline: boolean; lastSeen?: string; publicIp?: string | null }) => void;
  onDeviceTelemetry?: (payload: DeviceTelemetryEvent) => void;
  onWebRtcAnswer: (payload: WebRtcPayload) => void;
  onWebRtcIce: (payload: WebRtcPayload) => void;
  onWebRtcStatus?: (payload: WebRtcStatusPayload) => void;
}) {
  const socket: Socket = io(`${API_URL}/monitoring`, { auth: { token }, transports: ['websocket', 'polling'] });
  socket.on('location:update', callbacks.onLocation);
  socket.on('policy:updated', callbacks.onPolicy);
  if (callbacks.onDeviceStatus) socket.on('device:status', callbacks.onDeviceStatus);
  if (callbacks.onDeviceTelemetry) socket.on('device:telemetry', callbacks.onDeviceTelemetry);
  socket.on('webrtc:answer', callbacks.onWebRtcAnswer);
  socket.on('webrtc:ice-candidate', callbacks.onWebRtcIce);
  if (callbacks.onWebRtcStatus) socket.on('webrtc:status', callbacks.onWebRtcStatus);
  return socket;
}
