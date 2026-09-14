import test from 'node:test'
import assert from 'node:assert/strict'
import { GARDEN_SUGGESTIONS, gardenSuggestions } from '../src/gardenSuggestions.ts'
import { ENTRY_SCHEMA, cloneSchema } from '../src/world/schema.ts'

test('the entry rotation offers ten distinct, supported requests', () => {
  assert.equal(new Set(GARDEN_SUGGESTIONS).size,10)
  assert.deepEqual(gardenSuggestions(ENTRY_SCHEMA,0),GARDEN_SUGGESTIONS)
  assert.ok(!gardenSuggestions(ENTRY_SCHEMA).some(s=>s.includes('further off')||s.includes('one great tree')))
})

test('fulfilled tree, blossom and light requests leave the rotation and return when relevant', () => {
  const s=cloneSchema(ENTRY_SCHEMA)
  s.poles=[{bearing:'s',temperature:'warm-gold'}]
  s.species.trees=0;s.grandTree.present=false;s.palette.bloomColour='plum'
  const snapshot=JSON.stringify(s),suggestions=gardenSuggestions(s,0)
  for(const phrase of ['Just one light','Put the light behind me','Take the trees away','Make the blossom purple'])assert.ok(!suggestions.includes(phrase),phrase)
  assert.ok(gardenSuggestions(s,Math.PI).includes('Put the light behind me'))
  assert.ok(gardenSuggestions(ENTRY_SCHEMA,0).includes('Make the blossom purple'))
  assert.equal(JSON.stringify(s),snapshot)
})

test('saturated growth, cold and mist controls are not suggested again', () => {
  const s=cloneSchema(ENTRY_SCHEMA)
  s.ground.cover='lush';s.species={grass:1.5,tufts:1.5,trees:1.5,blooms:1.5};s.groves.character='dense'
  s.palette.blooms='abundant';s.palette.register='dusk-blue';s.mood={sky:'moonlit-blue',air:'misted'}
  const suggestions=gardenSuggestions(s)
  for(const phrase of ['Let it grow wilder','Let it go to seed','More flowers','Mistier','Colder'])assert.ok(!suggestions.includes(phrase),phrase)
  assert.ok(suggestions.includes('Quieter'))
  s.species.blooms=.5;s.mood.air='clear'
  assert.ok(gardenSuggestions(s).includes('More flowers'));assert.ok(gardenSuggestions(s).includes('Mistier'))
})
