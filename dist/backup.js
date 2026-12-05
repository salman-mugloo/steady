import {validateNotebook} from './notebook.js';
import {validateAcademy} from './academy-core.js';
import {validateRoutine} from './routine.js';
import {validateRoadmapStorage} from './roadmaps.js';
import {validateCoreBackup} from './core.js';
import {validateAIStorage} from './ai.js';
export function validateBackup(value){const clean=validateCoreBackup(value);validateAIStorage(clean.ai);clean.roadmaps=validateRoadmapStorage(clean.roadmaps);clean.routine=validateRoutine(clean.routine);clean.academy=validateAcademy(clean.academy);clean.notebook=validateNotebook(clean.notebook);return clean;}
