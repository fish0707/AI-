import * as migration_20261221_112437_initial from './20261221_112437_initial';
import * as migration_20261221_113803_brand_settings from './20261221_113803_brand_settings';

export const migrations = [
  {
    up: migration_20261221_112437_initial.up,
    down: migration_20261221_112437_initial.down,
    name: '20261221_112437_initial',
  },
  {
    up: migration_20261221_113803_brand_settings.up,
    down: migration_20261221_113803_brand_settings.down,
    name: '20261221_113803_brand_settings'
  },
];
