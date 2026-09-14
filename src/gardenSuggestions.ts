/** Product vocabulary only. Suggestions describe existing fields, and fulfilled
 * requests leave the rotation; the gardener remains the sole interpreter of prose. */
import { RANGES, type GardenSchema } from './world/schema'
import { standingFrom } from './world/facing'

export const GARDEN_SUGGESTIONS = [
  'Let it grow wilder',
  'Colder',
  'Put the light behind me',
  'More flowers',
  'Take the trees away',
  'Mistier',
  'Just one light',
  'Make the blossom purple',
  'Quieter',
  'Let it go to seed',
] as const

export function gardenSuggestions(s: GardenSchema, facing?: number): readonly string[] {
  const canThicken = s.ground.cover !== 'lush' || s.species.grass < RANGES['species.grass'].hi
    || s.species.tufts < RANGES['species.tufts'].hi || s.groves.character !== 'dense'
  const canFlower = s.species.blooms < RANGES['species.blooms'].hi || s.palette.blooms !== 'abundant'
  const hasTrees = s.species.trees > 0 || s.grandTree.present
  const canQuiet = s.species.blooms > 0 || s.palette.blooms !== 'none' || s.poles.length > 1
  return GARDEN_SUGGESTIONS.filter(said => {
    switch (said) {
      case 'Let it grow wilder': return canThicken || s.species.trees < RANGES['species.trees'].hi
      case 'Colder': return s.palette.register !== 'dusk-blue' || s.mood.sky !== 'moonlit-blue'
      case 'Put the light behind me': return facing === undefined || s.poles[0].bearing !== standingFrom(facing).behind
      case 'More flowers': return canFlower
      case 'Take the trees away': return hasTrees
      case 'Mistier': return s.mood.air !== 'misted'
      case 'Just one light': return s.poles.length > 1
      case 'Make the blossom purple': return s.palette.bloomColour !== 'plum' && s.species.blooms > 0
      case 'Quieter': return canQuiet
      case 'Let it go to seed': return canThicken || canFlower
    }
  })
}
