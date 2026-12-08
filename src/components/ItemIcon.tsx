import React from 'react';
import {
  Apple,
  Axe,
  BarChart3,
  BedDouble,
  Box,
  Castle,
  ChefHat,
  Columns3,
  Compass,
  Crosshair,
  Droplets,
  Fence,
  Fish,
  Flame,
  Grid2x2,
  Hammer,
  HeartPulse,
  Home,
  LampDesk,
  Layers,
  Leaf,
  Mountain,
  Package,
  Pickaxe,
  Radio,
  Shield,
  Skull,
  Sparkles,
  Sprout,
  Sword,
  Table2,
  Target,
  Trees,
  Utensils,
} from 'lucide-react';
import { ITEMS } from '../game/items';

export const ItemIcon: React.FC<{ itemId: string; className?: string }> = ({ itemId, className = 'w-5 h-5' }) => {
  const def = ITEMS[itemId];
  const color = def?.accentColor ?? '#cbd5e1';
  const key = def?.iconKey ?? itemId;

  const props = { className, style: { color } };

  switch (key) {
    case 'wood':
      return <Trees {...props} />;
    case 'stone':
      return <Mountain {...props} />;
    case 'leaves':
    case 'fiber':
      return <Leaf {...props} />;
    case 'iron':
      return <Layers {...props} />;
    case 'skin':
      return <Shield {...props} />;
    case 'meat_raw':
    case 'meat_cooked':
    case 'berries':
    case 'coconut':
      return <Utensils {...props} />;
    case 'apple':
      return <Apple {...props} />;
    case 'mushroom':
      return <Sprout {...props} />;
    case 'poison_mushroom':
      return <Skull {...props} />;
    case 'fish':
      return <Fish {...props} />;
    case 'water':
    case 'empty_bottle':
    case 'water_collector':
      return <Droplets {...props} />;
    case 'bandage':
      return <HeartPulse {...props} />;
    case 'axe':
      return <Axe {...props} />;
    case 'pickaxe':
      return <Pickaxe {...props} />;
    case 'knife':
    case 'spear':
      return <Sword {...props} />;
    case 'torch':
      return <Flame {...props} />;
    case 'bow':
    case 'crossbow':
    case 'arrows':
    case 'bolts':
      return <Target {...props} />;
    case 'pistol':
    case 'rifle':
    case 'shotgun':
    case 'ammo':
      return <Crosshair {...props} />;
    case 'campfire':
      return <Flame {...props} />;
    case 'foundation':
    case 'floor':
    case 'wall':
    case 'roof':
      return <Box {...props} />;
    case 'window_wall':
      return <Grid2x2 {...props} />;
    case 'stairs':
      return <BarChart3 {...props} />;
    case 'pillars':
      return <Columns3 {...props} />;
    case 'fence':
      return <Fence {...props} />;
    case 'watchtower':
      return <Castle {...props} />;
    case 'door':
    case 'shelter':
      return <Home {...props} />;
    case 'bed':
      return <BedDouble {...props} />;
    case 'table':
      return <Table2 {...props} />;
    case 'lantern':
      return <LampDesk {...props} />;
    case 'cooking_station':
      return <ChefHat {...props} />;
    case 'box':
      return <Package {...props} />;
    case 'workbench':
      return <Hammer {...props} />;
    case 'radio':
      return <Radio {...props} />;
    default:
      return <Sparkles {...props} />;
  }
};

export const CompassBadgeIcon: React.FC<{ className?: string }> = ({ className = 'w-4 h-4' }) => (
  <Compass className={className} />
);
