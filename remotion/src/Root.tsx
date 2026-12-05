import React from "react";
import { Composition } from "remotion";
import { BridgeShort, BRIDGE_FRAMES } from "./videos/bridge/Bridge";
import { HindenburgShort, HINDENBURG_FRAMES } from "./videos/hindenburg/Bridge";

export const RemotionRoot: React.FC = () => (
  <>
    <Composition id="BridgeShort" component={BridgeShort} durationInFrames={BRIDGE_FRAMES} fps={30} width={1080} height={1920} />
    <Composition id="HindenburgShort" component={HindenburgShort} durationInFrames={HINDENBURG_FRAMES} fps={30} width={1080} height={1920} />
  </>
);
