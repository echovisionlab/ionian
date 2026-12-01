import * as THREE from 'three';
import { ServiceState, ServiceType } from '../../types/engine';

export type GlobalEvents = {
  serviceStateUpdated: { type: ServiceType; state: ServiceState };
  interactionPositionUpdated: { position: THREE.Vector4Like };
  invalidRequest: { message: string };
};
