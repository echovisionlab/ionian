import { AssetEvents } from './topics/asset.js';
import { DataTextureEvents } from './topics/dataTexture.js';
import { GlobalEvents } from './topics/global.js';
import { SimulationEvents } from './topics/simulation.js';
import { MaterialTextureEvents } from './topics/texture.js';
import { TransitionEvents } from './topics/transition.js';

export type Events = GlobalEvents & SimulationEvents & DataTextureEvents & MaterialTextureEvents & TransitionEvents & AssetEvents;
