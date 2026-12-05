import test from 'node:test';
import assert from 'node:assert/strict';
import {roadmaps,validateRoadmapStorage} from '../dist/roadmaps.js';
import {courses} from '../dist/curriculum.js';
import {emptyState} from '../dist/core.js';
import {validateBackup} from '../dist/backup.js';
test('every learning track has a roadmap with distinct stages and outcomes',()=>{for(const id of [...courses.map(c=>c.id),'typing']){const stages=roadmaps[id];assert.ok(stages.length>=4);assert.equal(new Set(stages.map(s=>s.id)).size,stages.length);for(const s of stages){assert.ok(s.learn&&s.practice&&s.proof);if(s.source)assert.equal(new URL(s.source).protocol,'https:');}}});
test('roadmap evidence survives backup and old backups migrate',()=>{const state=emptyState();assert.deepEqual(validateBackup(state).roadmaps,{});state.roadmaps={'python/basics':{date:'2026-11-07',evidence:'I wrote a CSV parser and tested its empty input handling.'}};assert.deepEqual(validateBackup(state).roadmaps,state.roadmaps);assert.throws(()=>validateRoadmapStorage({'python/unknown':state.roadmaps['python/basics']}));assert.throws(()=>validateRoadmapStorage({'python/basics':{date:'2026-11-07',evidence:'done'}}));});
