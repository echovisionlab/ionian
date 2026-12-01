import { AssetEvents } from './topics/asset';
import { DataTextureEvents } from './topics/dataTexture';
import { GlobalEvents } from './topics/global';
import { SimulationEvents } from './topics/simulation';
import { MaterialTextureEvents } from './topics/texture';
import { TransitionEvents } from './topics/transition';

export type Events = GlobalEvents & SimulationEvents & DataTextureEvents & MaterialTextureEvents & TransitionEvents & AssetEvents;
