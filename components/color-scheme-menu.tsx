"use client";

import { ActionIcon, Menu, useMantineColorScheme, type MantineColorScheme } from "@mantine/core";
import { IconCheck, IconDeviceDesktop, IconMoon, IconSun } from "@tabler/icons-react";

const OPTIONS: { value: MantineColorScheme; label: string; icon: React.ReactNode }[] = [
  { value: "light", label: "Light", icon: <IconSun size={16} /> },
  { value: "dark", label: "Dark", icon: <IconMoon size={16} /> },
  { value: "auto", label: "System", icon: <IconDeviceDesktop size={16} /> },
];

/**
 * Choix du thème en trois positions : clair, sombre, ou celui du système.
 *
 * `colorScheme` vient du localStorage dès le premier rendu client, alors que le
 * serveur n'en sait rien : le lire dans le JSX toujours monté casserait
 * l'hydratation (voir « Dark mode » dans CLAUDE.md). On ne le lit donc que dans
 * la liste du menu, que Mantine ne monte qu'à l'ouverture, donc après
 * l'hydratation. Le bouton, lui, montre le schéma *effectif* par CSS seul.
 */
export function ColorSchemeMenu() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  return (
    <Menu position="bottom-end" width={160} shadow="md">
      <Menu.Target>
        <ActionIcon variant="default" size="lg" radius="md" aria-label="Colour scheme">
          <IconSun size={18} className="mantine-dark-hidden" />
          <IconMoon size={18} className="mantine-light-hidden" />
        </ActionIcon>
      </Menu.Target>
      <Menu.Dropdown>
        {OPTIONS.map((o) => (
          <Menu.Item
            key={o.value}
            leftSection={o.icon}
            rightSection={colorScheme === o.value ? <IconCheck size={14} /> : null}
            onClick={() => setColorScheme(o.value)}
            aria-current={colorScheme === o.value ? "true" : undefined}
          >
            {o.label}
          </Menu.Item>
        ))}
      </Menu.Dropdown>
    </Menu>
  );
}
