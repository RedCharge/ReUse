import React from 'react';
import {
  Armchair,
  Bike,
  BookOpen,
  Car,
  Coffee,
  Gamepad2,
  Headphones,
  Package,
  Plug,
  Shirt,
  Smartphone,
  Gem,
} from 'lucide-react';

export const CategoryIcon: React.FC<{
  category: string;
  className?: string;
}> = ({ category, className = 'w-5 h-5' }) => {
  switch (category) {
    case 'Electronics':
      return <Headphones className={className} />;
    case 'Phones':
      return <Smartphone className={className} />;
    case 'Fashion':
      return <Shirt className={className} />;
    case 'Furniture':
      return <Armchair className={className} />;
    case 'Home & Kitchen':
      return <Coffee className={className} />;
    case 'Appliances':
      return <Plug className={className} />;
    case 'Books':
      return <BookOpen className={className} />;
    case 'Sports':
      return <Bike className={className} />;
    case 'Vehicles':
      return <Car className={className} />;
    case 'Toys':
      return <Gamepad2 className={className} />;
    case 'Beauty':
      return <Gem className={className} />;
    default:
      return <Package className={className} />;
  }
};
