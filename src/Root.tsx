/**
 * src/Root.tsx
 * ============
 * Central registry of all Remotion HUD compositions.
 * Currently wired:
 *   - `FaceAudioHUD` (preset: `face-audio`)
 *
 * Planned next:
 *   - `SportsHUD` (preset: `sports`)
 *   - `GazeHUD` (preset: `gaze`)
 *
 * Dimensions, fps, and duration automatically adapt to the active video
 * reported inside `src/data/telemetry.json`.
 */

import "./index.css";
import React from "react";
import { Composition } from "remotion";
import type { CuesData, GazeTelemetryData, TelemetryData } from "./components/TelemetryTypes";
import broadcastForecastRaw from "./data/broadcast_forecast.json";
import smartHomeCaptionsRaw from "./data/smart_home_2040_captions.json";
import cardGridRaw from "./data/card_grid.json";
import cuesRaw from "./data/cues.json";
import newsMapRaw from "./data/news_map.json";
import onTheRecordCuesRaw from "./data/on_the_record_cues.json";
import onTheRecordRaw from "./data/on_the_record.json";
import predictionsRaw from "./data/predictions.json";
import telemetryRaw from "./data/telemetry.json";
import {
  BroadcastForecastHUD,
  type BroadcastForecastData,
  type CaptionWord,
} from "./templates/BroadcastForecastHUD";
import { CardGridShowcase, type CardGridData } from "./templates/CardGridShowcase";
import { ClaudeHeistHUD } from "./templates/ClaudeHeistHUD";
import { FaceAudioHUD } from "./templates/FaceAudioHUD";
import { GazeHUD } from "./templates/GazeHUD";
import { NewsMapHUD, type NewsMapData } from "./templates/NewsMapHUD";
import { NewYearGlowHUD } from "./templates/NewYearGlowHUD";
import { NewYearLikeCompareHUD } from "./templates/NewYearLikeCompareHUD";
import { NewYearParty20sHUD } from "./templates/NewYearParty20sHUD";
import { NewYearSkylineHUD } from "./templates/NewYearSkylineHUD";
import { XRecap2026HUD } from "./templates/XRecap2026HUD";
import {
  OnTheRecordHUD,
  type OnTheRecordCues,
  type OnTheRecordData,
} from "./templates/OnTheRecordHUD";
import { PredictionsHUD, type PredictionsData } from "./templates/PredictionsHUD";
import { SportsHUD, type SportsTelemetryData } from "./templates/SportsHUD";

const cues = cuesRaw as CuesData;
const newsMapData = newsMapRaw as NewsMapData;
const newsMapDuration =
  (newsMapData.scene1Frames ?? 225) +
  (newsMapData.scene2Frames ?? 225) +
  (newsMapData.scene3Frames ?? 150);
const broadcastForecastData = broadcastForecastRaw as BroadcastForecastData;
const smartHomeWords = ((smartHomeCaptionsRaw as { words?: CaptionWord[] }).words ?? []) as CaptionWord[];
const broadcastForecastDuration = Math.max(
  30,
  Math.round((broadcastForecastData.totalDurationSec ?? 41.2) * 30)
);
const cardGridData = cardGridRaw as CardGridData;
const cardGridDuration = Math.max(
  30,
  (cardGridData.cards?.length || 12) * Math.max(12, cardGridData.framesPerCard ?? 30)
);
const predictionsData = predictionsRaw as PredictionsData;
const onTheRecordData = onTheRecordRaw as unknown as OnTheRecordData;
const onTheRecordCues = onTheRecordCuesRaw as OnTheRecordCues;
const onTheRecordFps = Math.max(1, Math.round(onTheRecordData.meta?.fps || 30));
const onTheRecordFollowUpFrames = onTheRecordCues.followUpCard?.durationFrames ?? 0;
const onTheRecordDuration =
  Math.max(1, onTheRecordData.meta?.frameCount || 60) + onTheRecordFollowUpFrames;
const predictionsDuration =
  (predictionsData.introFrames ?? 90) +
  (predictionsData.items?.length || 5) * (predictionsData.slideFrames ?? 105) +
  (predictionsData.outroFrames ?? 150);
const rawPreset = (telemetryRaw as { preset?: string }).preset;
const faceAudioTelemetry = telemetryRaw as unknown as TelemetryData;
const gazeTelemetry = telemetryRaw as unknown as GazeTelemetryData;
const sportsTelemetry = telemetryRaw as unknown as SportsTelemetryData;

const defaultWidth = Math.max(320, Math.round(faceAudioTelemetry.meta?.width || 1280));
const defaultHeight = Math.max(240, Math.round(faceAudioTelemetry.meta?.height || 720));
const defaultFps = Math.max(1, Math.round(faceAudioTelemetry.meta?.fps || 30));
const defaultDuration = Math.max(1, Math.round(faceAudioTelemetry.meta?.frameCount || 60));

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Composition
        id="FaceAudioHUD"
        component={FaceAudioHUD}
        durationInFrames={defaultDuration}
        fps={defaultFps}
        width={defaultWidth}
        height={defaultHeight}
        defaultProps={{
          telemetry: faceAudioTelemetry,
          cues,
        }}
      />
      <Composition
        id="GazeHUD"
        component={GazeHUD}
        durationInFrames={rawPreset === "gaze" ? defaultDuration : 60}
        fps={defaultFps}
        width={1080}
        height={960}
        defaultProps={{
          telemetry: gazeTelemetry,
          cues,
        }}
      />
      <Composition
        id="SportsHUD"
        component={SportsHUD}
        durationInFrames={rawPreset === "sports" ? defaultDuration : 60}
        fps={defaultFps}
        width={1080}
        height={1350}
        defaultProps={{
          telemetry: sportsTelemetry,
          cues,
        }}
      />
      <Composition
        id="CardGridShowcase"
        component={CardGridShowcase}
        durationInFrames={cardGridDuration}
        fps={30}
        width={1280}
        height={720}
        defaultProps={{
          data: cardGridData,
        }}
      />
      <Composition
        id="PredictionsHUD"
        component={PredictionsHUD}
        durationInFrames={predictionsDuration}
        fps={30}
        width={1280}
        height={720}
        defaultProps={{
          data: predictionsData,
        }}
      />
      <Composition
        id="NewsMapHUD"
        component={NewsMapHUD}
        durationInFrames={newsMapDuration}
        fps={30}
        width={1280}
        height={720}
        defaultProps={{
          data: newsMapData,
        }}
      />
      <Composition
        id="NewYearGlowHUD"
        component={NewYearGlowHUD}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="NewYearSkylineHUD"
        component={NewYearSkylineHUD}
        durationInFrames={240}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="NewYearParty20sHUD"
        component={NewYearParty20sHUD}
        durationInFrames={600}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="NewYearLikeCompareHUD"
        component={NewYearLikeCompareHUD}
        durationInFrames={300}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="XRecap2026HUD"
        component={XRecap2026HUD}
        durationInFrames={900}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="ClaudeHeistHUD"
        component={ClaudeHeistHUD}
        durationInFrames={750}
        fps={30}
        width={1920}
        height={1080}
      />
      <Composition
        id="BroadcastForecastHUD"
        component={BroadcastForecastHUD}
        durationInFrames={broadcastForecastDuration}
        fps={30}
        width={1920}
        height={1080}
        defaultProps={{
          data: broadcastForecastData,
          words: smartHomeWords,
        }}
      />
      <Composition
        id="OnTheRecordHUD"
        component={OnTheRecordHUD}
        durationInFrames={onTheRecordDuration}
        fps={onTheRecordFps}
        width={1920}
        height={1080}
        defaultProps={{
          telemetry: onTheRecordData,
          cues: onTheRecordCues,
        }}
      />
    </>
  );
};
