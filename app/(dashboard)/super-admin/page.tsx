'use client';

import { getAllUsers, getAllLocations } from '@/lib/api';
import { Card } from '@/components/ui/card';
import { Users, MapPin } from 'lucide-react';
import { useEffect, useState } from 'react';
import { User, Location } from '@/lib/types';
import { Spinner } from '@/components/ui/spinner';

export default function SuperAdminDashboard() {
  const [users, setUsers] = useState<User[]>([]);
  const [locations, setLocations] = useState<Location[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    const fetchData = async () => {
      const fetchedUsers = await getAllUsers();
      const fetchedLocations = await getAllLocations();
      setUsers(fetchedUsers);
      setLocations(fetchedLocations);
      setIsLoading(false);
    };
    fetchData();
  }, []);

  const stats = [
    {
      label: 'Total Pengguna',
      value: users.length,
      icon: Users,
      bgColor: 'bg-blue-100',
      iconColor: 'text-blue-600',
    },
    {
      label: 'Lokasi PKL',
      value: locations.length,
      icon: MapPin,
      bgColor: 'bg-green-100',
      iconColor: 'text-green-600',
    },
  ];

  return (
    <div className="space-y-8">
      <div>
        <h2 className="text-2xl font-bold text-gray-900">Dashboard Super Admin</h2>
        <p className="text-gray-600 mt-1">Kelola sistem SIMPKL</p>
      </div>

      {isLoading ? (
        <div className="flex justify-center p-8"><Spinner /></div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {stats.map((stat) => {
            const Icon = stat.icon;
            return (
              <Card key={stat.label} className="p-6">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-sm text-gray-600">{stat.label}</p>
                    <p className="text-3xl font-bold text-gray-900 mt-2">{stat.value}</p>
                  </div>
                  <div className={`${stat.bgColor} p-3 rounded-lg`}>
                    <Icon className={`h-6 w-6 ${stat.iconColor}`} />
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
