'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { Camera, Square, Video, Volume2, VolumeX } from 'lucide-react';
import { MonitoringDeviceBar } from '@/components/monitoring-device-bar';
import {
  MonitoringAuthGate,
  UnpairedChildState,
  useMonitoring,
} from '@/components/monitoring-provider';
import type {
  WebRtcPayload,
  WebRtcStatusPayload,
} from '@/lib/monitoring-socket';
import { clientLogger } from '@/lib/client-logger';

type StreamStatus = 'idle' | 'connecting' | 'live' | 'error';

export default function LiveCameraPage() {
  const {
    selected,
    selectedSlot,
    setMessage,
    socketRef,
    registerWebRtcListener,
  } = useMonitoring();

  const [streamStatus, setStreamStatus] = useState<StreamStatus>('idle');
  const [cameraFacing, setCameraFacing] = useState<'front' | 'back'>('front');
  const [audioMuted, setAudioMuted] = useState(false);
  const [streamError, setStreamError] = useState('');
  const [childWarning, setChildWarning] = useState('');
  const [childStage, setChildStage] = useState('');
  const [statsText, setStatsText] = useState('');

  const peerRef = useRef<RTCPeerConnection | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const pendingIce = useRef<RTCIceCandidateInit[]>([]);
  const connectTimerRef = useRef<number | null>(null);
  const disconnectTimerRef = useRef<number | null>(null);
  const statsTimerRef = useRef<number | null>(null);
  const selectedDeviceIdRef = useRef('');
  selectedDeviceIdRef.current = selected?.device.id ?? '';

  const streaming = streamStatus === 'live';
  const connecting = streamStatus === 'connecting';
  const requestDisabled = !selected?.device.isOnline || connecting || streaming;

  const clearConnectTimer = useCallback(() => {
    if (connectTimerRef.current !== null) {
      window.clearTimeout(connectTimerRef.current);
      connectTimerRef.current = null;
    }
  }, []);

  const clearDisconnectTimer = useCallback(() => {
    if (disconnectTimerRef.current !== null) {
      window.clearTimeout(disconnectTimerRef.current);
      disconnectTimerRef.current = null;
    }
  }, []);

  const clearStatsTimer = useCallback(() => {
    if (statsTimerRef.current !== null) {
      window.clearInterval(statsTimerRef.current);
      statsTimerRef.current = null;
    }
  }, []);

  const closeStream = useCallback(
    (sendHangup = true, nextStatus: StreamStatus = 'idle') => {
      clearConnectTimer();
      clearDisconnectTimer();
      clearStatsTimer();
      const targetDeviceId = selectedDeviceIdRef.current;
      if (sendHangup && targetDeviceId) {
        socketRef.current?.emit('webrtc:hangup', { deviceId: targetDeviceId });
      }
      peerRef.current?.close();
      peerRef.current = null;
      pendingIce.current = [];
      if (videoRef.current) videoRef.current.srcObject = null;
      setStreamStatus(nextStatus);
      setStatsText('');
      if (nextStatus !== 'connecting') {
        setChildStage('');
      }
      if (sendHangup && nextStatus === 'idle') {
        setStreamError('');
        setChildWarning('');
        setMessage('Live view stopped.');
      }
    },
    [clearConnectTimer, clearDisconnectTimer, clearStatsTimer, setMessage, socketRef],
  );

  const failStream = useCallback(
    (reason: string, sendHangup = false) => {
      closeStream(sendHangup, 'error');
      setStreamError(reason);
      setMessage(reason);
    },
    [closeStream, setMessage],
  );

  const acceptAnswer = useCallback(
    async (payload: WebRtcPayload) => {
      const peer = peerRef.current;
      if (!peer || !payload.sdp || peer.signalingState !== 'have-local-offer') {
        return;
      }
      try {
        await peer.setRemoteDescription({ type: 'answer', sdp: payload.sdp });
        for (const candidate of pendingIce.current.splice(0)) {
          await peer.addIceCandidate(candidate);
        }
      } catch {
        failStream('The child answered, but the media connection could not be completed.');
      }
    },
    [failStream],
  );

  const acceptIce = useCallback(
    async (payload: WebRtcPayload) => {
      if (!payload.candidate) return;
      if (!peerRef.current?.remoteDescription) {
        pendingIce.current.push(payload.candidate);
        return;
      }
      await peerRef.current
        .addIceCandidate(payload.candidate)
        .catch(() => failStream('A network candidate could not be added.'));
    },
    [failStream],
  );

  useEffect(() => {
    registerWebRtcListener({
      onAnswer: (payload) => void acceptAnswer(payload),
      onIce: (payload) => void acceptIce(payload),
      onStatus: (payload: WebRtcStatusPayload) => {
        if (payload.deviceId !== selectedDeviceIdRef.current) return;
        const stage = payload.stage ?? '';
        const detail = payload.detail ?? '';
        if (detail) setChildStage(detail);
        if (stage === 'CAMERA_FIRST_FRAME') {
          setChildWarning('');
        } else if (
          stage === 'FGS_BLOCKED' ||
          stage === 'CAMERA_PREEMPTED' ||
          stage === 'CAMERA_ERROR' ||
          stage === 'AUDIO_ERROR' ||
          stage === 'PERMISSION_MISSING' ||
          stage === 'SDP_ERROR'
        ) {
          setChildWarning(detail || stage);
        }
      },
      onCameraDisabled: () => {
        if (peerRef.current) {
          failStream('Camera was disabled in Protection rules.');
        }
      },
      onDeviceOffline: (reason) => {
        if (peerRef.current) failStream(reason);
      },
      onChildSwitch: () => {
        if (peerRef.current) closeStream(true, 'idle');
      },
    });
    return () => {
      registerWebRtcListener(null);
      closeStream(Boolean(peerRef.current), 'idle');
    };
  }, [acceptAnswer, acceptIce, closeStream, failStream, registerWebRtcListener]);

  function toggleAudioMute() {
    const video = videoRef.current;
    if (!video) return;
    const nextMuted = !video.muted;
    video.muted = nextMuted;
    setAudioMuted(nextMuted);
    if (!nextMuted) void video.play().catch(() => {});
  }

  function switchCamera(nextFacing: 'front' | 'back') {
    if (connecting) return;
    setCameraFacing(nextFacing);
    if (!streaming || !selected || !socketRef.current) return;
    socketRef.current.emit(
      'webrtc:switch-camera',
      { deviceId: selected.device.id, cameraFacing: nextFacing },
      (response?: { ok?: boolean; error?: string }) => {
        if (response?.ok === false) {
          setStreamError(response.error ?? 'Could not switch camera.');
        } else {
          setStreamError('');
          setMessage(`Switched to ${nextFacing} camera.`);
        }
      },
    );
  }

  async function requestStream(facing: 'front' | 'back' = cameraFacing) {
    if (!selected || connecting || streaming) return;
    if (selected.device.policy.cameraDisabled) {
      failStream(
        'Camera is disabled in Protection rules. Uncheck "Disable camera" to start live view.',
      );
      return;
    }
    if (!socketRef.current?.connected) {
      failStream('Monitoring socket is disconnected. Refresh the page and try again.');
      return;
    }
    closeStream(false, 'connecting');
    setStreamError('');
    setChildWarning('');
    setChildStage('Sending encrypted offer...');
    setMessage(`Connecting to ${selected.child.username}'s ${facing} camera...`);
    connectTimerRef.current = window.setTimeout(() => {
      if (peerRef.current && peerRef.current.connectionState !== 'connected') {
        failStream(
          'Live view timed out. Confirm the child device is online and try again.',
          true,
        );
      }
    }, 20000);
    try {
      const turnUrl = process.env.NEXT_PUBLIC_WEBRTC_TURN_URL;
      const iceServers: RTCIceServer[] = [{ urls: 'stun:stun.l.google.com:19302' }];
      if (turnUrl) {
        const turnUrls = turnUrl.includes('transport=')
          ? turnUrl
          : [turnUrl, `${turnUrl}?transport=tcp`];
        iceServers.push({
          urls: turnUrls,
          username: process.env.NEXT_PUBLIC_WEBRTC_TURN_USERNAME,
          credential: process.env.NEXT_PUBLIC_WEBRTC_TURN_PASSWORD,
        });
      }
      const icePolicy =
        process.env.NEXT_PUBLIC_WEBRTC_ICE_POLICY === 'relay' && turnUrl
          ? 'relay'
          : 'all';
      const peer = new RTCPeerConnection({
        iceServers,
        iceTransportPolicy: icePolicy,
      });
      peerRef.current = peer;
      statsTimerRef.current = window.setInterval(() => {
        if (!peerRef.current) return;
        void peerRef.current.getStats().then((report) => {
          let frames = 0;
          let videoKb = 0;
          let audioKb = 0;
          let pairInfo: string = peer.iceConnectionState;
          report.forEach((stat) => {
            if (stat.type === 'inbound-rtp' && stat.kind === 'video') {
              frames = Number(stat.framesDecoded ?? 0);
              videoKb = Math.round(Number(stat.bytesReceived ?? 0) / 1024);
            }
            if (stat.type === 'inbound-rtp' && stat.kind === 'audio') {
              audioKb = Math.round(Number(stat.bytesReceived ?? 0) / 1024);
            }
            if (stat.type === 'candidate-pair' && stat.state === 'succeeded' && stat.nominated) {
              const local = report.get(stat.localCandidateId) as { candidateType?: string } | undefined;
              const remote = report.get(stat.remoteCandidateId) as { candidateType?: string } | undefined;
              if (local?.candidateType || remote?.candidateType) {
                pairInfo = `${local?.candidateType ?? '?'}↔${remote?.candidateType ?? '?'}`;
              }
            }
          });
          setStatsText(`ICE: ${pairInfo} · Video: ${frames} frames (${videoKb} KB) · Audio: ${audioKb} KB`);
        }).catch(() => {});
      }, 2000);
      const markLive = () => {
        clearConnectTimer();
        clearDisconnectTimer();
        setStreamError('');
        setStreamStatus('live');
        setMessage('Live camera and audio connected.');
      };
      const handleTransientDisconnect = () => {
        if (!peerRef.current || disconnectTimerRef.current !== null) return;
        setMessage('Child network unstable — waiting for reconnection...');
        disconnectTimerRef.current = window.setTimeout(() => {
          disconnectTimerRef.current = null;
          if (
            peerRef.current &&
            peerRef.current.connectionState !== 'connected' &&
            peerRef.current.iceConnectionState !== 'connected'
          ) {
            failStream(
              'Child connection lost (mobile data may have run out or the phone turned off).',
              true,
            );
          }
        }, 10000);
      };
      peer.ontrack = (event) => {
        const video = videoRef.current;
        if (!video) return;
        const stream = event.streams[0] ?? new MediaStream([event.track]);
        if (video.srcObject !== stream) video.srcObject = stream;
        video.muted = false;
        setAudioMuted(false);
        void video.play().catch(() => {
          video.muted = true;
          setAudioMuted(true);
          void video.play().catch(() => {});
        });
      };
      peer.onicecandidate = (event) => {
        if (event.candidate) {
          clientLogger.info('webrtc_local_ice_candidate', {
            type: event.candidate.type ?? 'unknown',
          });
          socketRef.current?.emit('webrtc:ice-candidate', {
            deviceId: selected.device.id,
            candidate: event.candidate.toJSON(),
          });
        }
      };
      peer.oniceconnectionstatechange = () => {
        clientLogger.info('webrtc_ice_state', { state: peer.iceConnectionState });
        if (
          peer.iceConnectionState === 'connected' ||
          peer.iceConnectionState === 'completed'
        ) {
          markLive();
        }
        if (peer.iceConnectionState === 'disconnected') handleTransientDisconnect();
        if (peer.iceConnectionState === 'failed') {
          failStream('Could not establish media relay connection. Please try again.', true);
        }
      };
      peer.onconnectionstatechange = () => {
        if (peer.connectionState === 'connected') markLive();
        if (peer.connectionState === 'disconnected') handleTransientDisconnect();
        if (peer.connectionState === 'failed') {
          failStream(
            'Child connection lost (mobile data may have run out or the phone turned off).',
            true,
          );
        }
      };
      const offer = await peer.createOffer({
        offerToReceiveAudio: true,
        offerToReceiveVideo: true,
      });
      await peer.setLocalDescription(offer);
      socketRef.current?.emit(
        'webrtc:offer',
        {
          deviceId: selected.device.id,
          type: offer.type,
          sdp: offer.sdp,
          cameraFacing: facing,
        },
        (response?: { ok?: boolean; wakeUpSent?: boolean; error?: string }) => {
          if (response?.ok === false) {
            const detail = response.wakeUpSent
              ? `${response.error ?? 'Child device is offline'} (wake-up sent).`
              : (response.error ?? 'Child device is offline.');
            failStream(detail);
          }
        },
      );
    } catch (error) {
      failStream(
        error instanceof Error ? error.message : 'Could not start live view.',
      );
    }
  }

  return (
    <MonitoringAuthGate>
      <div className="mx-auto max-w-7xl space-y-5">
        <MonitoringDeviceBar onDeviceSwitch={() => closeStream(Boolean(peerRef.current), 'idle')} />

        {selectedSlot && !selected ? (
          <UnpairedChildState
            childName={selectedSlot.child.username}
            featureName="live camera & audio"
          />
        ) : (
        <section className="rounded-2xl border border-slate-200/80 bg-white p-5 shadow-xs sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-slate-100 pb-4">
            <div className="flex items-center gap-3">
              <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-orange-50 text-[#f16521]">
                <Video className="h-5 w-5" />
              </span>
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-semibold text-slate-900">
                    Live Camera &amp; Audio
                    {selected ? ` · ${selected.child.username}` : ''}
                  </h2>
                  {streaming ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-red-50 px-2 py-0.5 text-[11px] font-bold text-red-600 ring-1 ring-red-200">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-red-600" />
                      LIVE
                    </span>
                  ) : null}
                </div>
                <p className="text-xs text-slate-500">
                  Direct P2P WebRTC encrypted stream; media is never stored on the backend.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="inline-flex rounded-xl border border-slate-200 bg-slate-50 p-1">
                <button
                  type="button"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                    cameraFacing === 'front'
                      ? 'bg-white text-[#f16521] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  disabled={!selected?.device.isOnline || connecting}
                  onClick={() => switchCamera('front')}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Front camera
                </button>
                <button
                  type="button"
                  className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition disabled:opacity-50 ${
                    cameraFacing === 'back'
                      ? 'bg-white text-[#f16521] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                  disabled={!selected?.device.isOnline || connecting}
                  onClick={() => switchCamera('back')}
                >
                  <Camera className="h-3.5 w-3.5" />
                  Back camera
                </button>
              </div>

              <button
                type="button"
                className="inline-flex items-center gap-2 rounded-xl bg-[#f16521] px-4 py-2 text-xs font-semibold text-white shadow-xs transition hover:bg-[#d95012] disabled:cursor-not-allowed disabled:opacity-50 sm:text-sm"
                disabled={requestDisabled}
                onClick={() => void requestStream(cameraFacing)}
              >
                <Video className="h-4 w-4" />
                {connecting
                  ? 'Connecting...'
                  : streaming
                    ? 'Live active'
                    : 'Request live view'}
              </button>

              {streaming ? (
                <button
                  type="button"
                  className={`inline-flex items-center gap-1.5 rounded-xl border px-3.5 py-2 text-xs font-semibold transition sm:text-sm ${
                    audioMuted
                      ? 'border-amber-300 bg-amber-50 text-amber-800'
                      : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50'
                  }`}
                  onClick={toggleAudioMute}
                >
                  {audioMuted ? (
                    <VolumeX className="h-4 w-4" />
                  ) : (
                    <Volume2 className="h-4 w-4" />
                  )}
                  {audioMuted ? 'Unmute audio' : 'Mute audio'}
                </button>
              ) : null}

              {connecting || streaming ? (
                <button
                  type="button"
                  className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 sm:text-sm"
                  onClick={() => closeStream(true, 'idle')}
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  Stop
                </button>
              ) : null}
            </div>
          </div>

          <div className="relative mt-4 overflow-hidden rounded-xl bg-slate-950">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              controls={streaming}
              onVolumeChange={() => {
                if (videoRef.current) setAudioMuted(videoRef.current.muted);
              }}
              className="min-h-96 max-h-[72vh] w-full object-contain"
            />
            {!connecting && !streaming ? (
              <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center px-6 text-center text-slate-400">
                <span className="flex h-14 w-14 items-center justify-center rounded-2xl bg-white/5 text-slate-300 ring-1 ring-white/10">
                  <Video className="h-6 w-6" />
                </span>
                <p className="mt-3 text-sm font-medium text-slate-200">
                  Live viewer is idle
                </p>
                <p className="mt-1 max-w-md text-xs text-slate-400">
                  Select Front or Back camera and click Request live view to start an
                  encrypted stream.
                </p>
              </div>
            ) : null}
            {connecting ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center gap-3 bg-slate-950/85 px-4 text-center text-white">
                <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/25 border-t-[#f16521]" />
                <p className="text-sm font-medium">
                  Connecting to {selected?.child.username}&apos;s {cameraFacing} camera...
                </p>
                <p className="text-xs text-slate-300">
                  Establishing encrypted WebRTC relay stream
                </p>
              </div>
            ) : null}
          </div>

          {childStage || statsText ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-200/80 bg-slate-50 px-4 py-2 text-xs text-slate-600">
              <span>{childStage || 'WebRTC session active'}</span>
              {statsText ? <span className="font-mono text-slate-700">{statsText}</span> : null}
            </div>
          ) : null}

          {childWarning ? (
            <div className="mt-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-2.5 text-xs font-medium text-amber-800">
              Child phone notice: {childWarning}
            </div>
          ) : null}

          {streamError ? (
            <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-red-200 bg-red-50 px-4 py-2.5 text-sm text-red-700">
              <span>{streamError}</span>
              <button
                type="button"
                className="font-semibold underline"
                onClick={() => {
                  setStreamError('');
                  void requestStream(cameraFacing);
                }}
              >
                Retry
              </button>
            </div>
          ) : null}
        </section>
        )}
      </div>
    </MonitoringAuthGate>
  );
}
