"use client";

import { useMemo, useState, useSyncExternalStore } from "react";
import {
  ActionIcon,
  AppShell,
  Badge,
  Box,
  Burger,
  Button,
  Card,
  Container,
  Group,
  NavLink,
  ScrollArea,
  SegmentedControl,
  Stack,
  Text,
  Textarea,
  ThemeIcon,
  Title,
  useComputedColorScheme,
  useMantineColorScheme,
} from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import {
  IconArrowRight,
  IconBrandGithub,
  IconCalendar,
  IconCheck,
  IconCopy,
  IconDownload,
  IconLink,
  IconMail,
  IconMapPin,
  IconMoon,
  IconPhone,
  IconQrcode,
  IconShare,
  IconShare2,
  IconSun,
  IconLetterT,
  IconUser,
  IconWifi,
} from "@tabler/icons-react";
import { notifications } from "@mantine/notifications";
import { downloadBlob, slugify } from "@/lib/utils";
import {
  buildQrPayload,
  defaultDataFor,
  QR_TYPE_META,
  TYPE_ORDER,
  type QrFormData,
  type QrType,
} from "@/lib/qr-payloads";
import {
  DEFAULT_APPEARANCE,
  capacityFor,
  exceedsCapacity,
  payloadByteLength,
  type QrAppearance,
} from "@/lib/qr-appearance";
import { TypeForm } from "@/components/type-forms";
import { QrPreview, renderQrPngBlob } from "@/components/qr-preview";
import { AppearancePanel } from "@/components/appearance-panel";
import { BatchMode } from "@/components/batch-mode";
import { UpdateButton } from "@/components/update-button";

/**
 * `navigator` n'existe pas au rendu serveur. useSyncExternalStore expose un
 * instantané serveur (`false`) distinct de l'instantané client, donc le premier
 * rendu concorde et l'hydratation ne peut pas échouer — contrairement à un
 * `typeof navigator !== "undefined"` évalué directement dans le JSX.
 */
const neverChanges = () => () => {};
const readShareSupport = () =>
  typeof navigator !== "undefined" && typeof navigator.share === "function";
const noShareOnServer = () => false;

type PreviewTab = "qr" | "raw";

const SOURCE_URL = "https://github.com/KoassiAkakpo/qr-studio";

const TYPE_ICONS: Record<QrType, React.ReactNode> = {
  calendar: <IconCalendar size={16} />,
  email: <IconMail size={16} />,
  location: <IconMapPin size={16} />,
  person: <IconUser size={16} />,
  phone: <IconPhone size={16} />,
  social: <IconShare2 size={16} />,
  text: <IconLetterT size={16} />,
  url: <IconLink size={16} />,
  wifi: <IconWifi size={16} />,
};

export default function Home() {
  const [mode, setMode] = useState<"single" | "batch">("single");
  const [type, setType] = useState<QrType>("person");
  const [formData, setFormData] = useState<QrFormData>(() => defaultDataFor("person"));
  const [appearance, setAppearance] = useState<QrAppearance>(DEFAULT_APPEARANCE);
  const [previewTab, setPreviewTab] = useState<PreviewTab>("qr");
  const [copied, setCopied] = useState(false);
  const [busy, setBusy] = useState(false);
  const { setColorScheme } = useMantineColorScheme();
  const computedScheme = useComputedColorScheme("light", { getInitialValueInEffect: true });

  const payload = useMemo(() => buildQrPayload(formData), [formData]);
  const bytes = payloadByteLength(payload);
  const capacity = capacityFor(appearance.ecl);
  const overCapacity = exceedsCapacity(payload, appearance.ecl);
  // Un payload trop long fait échouer la génération : on coupe les actions qui
  // rendraient une image plutôt que de laisser l'erreur remonter.
  const canRender = Boolean(payload) && !overCapacity;
  const canShare = useSyncExternalStore(neverChanges, readShareSupport, noShareOnServer);

  // Sous `md`, la sidebar devient un tiroir ouvert par le burger de l'en-tête.
  const [navOpened, { toggle: toggleNav, close: closeNav }] = useDisclosure(false);

  const switchType = (t: QrType) => {
    setType(t);
    setFormData(defaultDataFor(t));
    // Sur mobile le tiroir couvre le formulaire : on le referme une fois le
    // type choisi pour montrer aussitôt le résultat.
    closeNav();
  };

  const handleDownload = async () => {
    setBusy(true);
    try {
      const blob = await renderQrPngBlob(payload, appearance);
      const base =
        formData.type === "person"
          ? `${formData.firstName} ${formData.lastName}`
          : payload.slice(0, 30);
      downloadBlob(blob, `qr-${type}-${slugify(base, "code")}.png`);
    } catch (e) {
      notifications.show({
        color: "red",
        title: "Export failed",
        message: e instanceof Error ? e.message : "Could not export this QR code.",
      });
    } finally {
      setBusy(false);
    }
  };

  const handleCopyImage = async () => {
    try {
      const blob = await renderQrPngBlob(payload, appearance);
      await navigator.clipboard.write([new ClipboardItem({ "image/png": blob })]);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {
      notifications.show({
        color: "red",
        title: "Copy unavailable",
        message: "This browser cannot copy images — use Export PNG instead.",
      });
    }
  };

  const handleShare = async () => {
    try {
      // Partager le PNG quand c'est possible ; sinon le payload en texte.
      if (canRender) {
        const blob = await renderQrPngBlob(payload, appearance);
        const file = new File([blob], "qr-code.png", { type: "image/png" });
        if (navigator.canShare?.({ files: [file] })) {
          await navigator.share({ files: [file], title: "QR Code" });
          return;
        }
      }
      await navigator.share({ text: payload, title: "QR Code" });
    } catch (e) {
      // Fermer la feuille de partage lève AbortError : ce n'est pas un échec.
      if (e instanceof Error && e.name === "AbortError") return;
      notifications.show({
        color: "red",
        title: "Share failed",
        message: e instanceof Error ? e.message : "Could not share this QR code.",
      });
    }
  };

  const handleCopyRaw = async () => {
    await navigator.clipboard.writeText(payload);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <AppShell
      // `alt` : la sidebar part du haut de la fenêtre et l'en-tête ne couvre que
      // la zone de contenu, la marque en tête de sidebar s'aligne avec lui.
      layout="alt"
      header={{ height: 60 }}
      navbar={{ width: 248, breakpoint: "md", collapsed: { mobile: !navOpened } }}
      padding={0}
    >
      <AppShell.Header
        style={{
          // Suit le schéma de couleurs au lieu d'un blanc figé, tout en gardant
          // la translucidité du bandeau collant.
          background: "color-mix(in srgb, var(--mantine-color-body) 85%, transparent)",
          backdropFilter: "blur(6px)",
        }}
      >
        <Group h="100%" px="md" justify="space-between" wrap="nowrap" gap="sm">
          <Group gap="sm" wrap="nowrap" style={{ minWidth: 0 }}>
            <Burger
              opened={navOpened}
              onClick={toggleNav}
              hiddenFrom="md"
              size="sm"
              aria-label="Toggle QR type navigation"
            />
            {/* Sous `md`, la marque n'est plus visible dans la sidebar repliée :
                elle reprend sa place dans l'en-tête. */}
            <ThemeIcon size="md" radius="md" variant="filled" hiddenFrom="md">
              <IconQrcode size={18} />
            </ThemeIcon>
            <Group gap="xs" wrap="nowrap" align="baseline" style={{ minWidth: 0 }}>
              <Title order={4} tt="capitalize" style={{ whiteSpace: "nowrap" }}>
                {mode === "batch" ? "Multiple Codes" : QR_TYPE_META[type].label}
              </Title>
              <Text size="sm" c="dimmed" truncate visibleFrom="lg">
                {mode === "batch"
                  ? `${QR_TYPE_META[type].label} · one QR code per spreadsheet row`
                  : QR_TYPE_META[type].hint}
              </Text>
            </Group>
          </Group>
          <Group gap="xs" wrap="nowrap">
            {/* Ne rend rien tant qu'aucun nouveau build n'attend. Placé en
                tête du groupe : quand il apparaît, il pousse les icônes au
                lieu de les déplacer sous lui. */}
            <UpdateButton />
            <SegmentedControl
              value={mode}
              onChange={(v) => setMode(v as "single" | "batch")}
              data={[
                { value: "single", label: "Single" },
                { value: "batch", label: "Multiple Codes" },
              ]}
              visibleFrom="sm"
            />
            {/* ActionIcon polymorphe en <a> : un bouton enveloppé dans un lien
                serait un contrôle interactif imbriqué dans un autre. `rel`
                empêche la page ouverte d'atteindre `window.opener`. */}
            <ActionIcon
              component="a"
              href={SOURCE_URL}
              target="_blank"
              rel="noreferrer noopener"
              variant="default"
              size="lg"
              radius="md"
              aria-label="View the source on GitHub"
            >
              <IconBrandGithub size={18} />
            </ActionIcon>
            {/* Les deux icônes sont rendues et c'est le CSS qui en masque une.
                Choisir en JS ferait diverger le rendu serveur du premier rendu
                client dès qu'un thème explicite est stocké, et l'hydratation
                échouerait. Le schéma calculé ne sert que dans le gestionnaire
                de clic, où il n'influence aucun rendu. */}
            <ActionIcon
              variant="default"
              size="lg"
              radius="md"
              onClick={() => setColorScheme(computedScheme === "dark" ? "light" : "dark")}
              aria-label="Toggle colour scheme"
            >
              <IconSun size={18} className="mantine-light-hidden" />
              <IconMoon size={18} className="mantine-dark-hidden" />
            </ActionIcon>
          </Group>
        </Group>
      </AppShell.Header>

      <AppShell.Navbar p="md">
        <AppShell.Section>
          <Group gap="sm" wrap="nowrap" mb="lg">
            {/* En layout `alt`, le tiroir mobile recouvre l'en-tête et son
                burger : il lui faut sa propre fermeture. */}
            <Burger
              opened={navOpened}
              onClick={toggleNav}
              hiddenFrom="md"
              size="sm"
              aria-label="Close QR type navigation"
            />
            <ThemeIcon size="lg" radius="md" variant="filled">
              <IconQrcode size={20} />
            </ThemeIcon>
            <div>
              <Text fw={700} lh={1.2}>QR Studio</Text>
              <Text size="xs" c="dimmed" lh={1.2}>Custom QR Generator</Text>
            </div>
          </Group>
          {/* Sur mobile, le choix du mode quitte l'en-tête trop étroit pour
              rejoindre le tiroir. */}
          <SegmentedControl
            value={mode}
            onChange={(v) => { setMode(v as "single" | "batch"); closeNav(); }}
            data={[
              { value: "single", label: "Single" },
              { value: "batch", label: "Multiple" },
            ]}
            fullWidth
            mb="md"
            hiddenFrom="sm"
          />
          <Text size="xs" fw={700} c="dimmed" tt="uppercase" lts={1} mb="xs" px="xs">
            QR code type
          </Text>
        </AppShell.Section>

        {/* La sidebar occupe toute la hauteur de la fenêtre : contrairement à
            l'ancienne colonne logée dans le contenu, elle ne laisse aucun vide
            sous elle, et l'encart du bas comble l'espace restant. */}
        <AppShell.Section grow component={ScrollArea} mx="-md" px="md">
          <Stack gap={4} component="nav" aria-label="QR code type">
            {TYPE_ORDER.map((t) => (
              <NavLink
                key={t}
                component="button"
                type="button"
                label={QR_TYPE_META[t].label}
                leftSection={TYPE_ICONS[t]}
                active={type === t}
                aria-current={type === t ? "page" : undefined}
                onClick={() => switchType(t)}
                variant="light"
                fw={500}
                style={{ borderRadius: "var(--mantine-radius-md)" }}
              />
            ))}
          </Stack>
        </AppShell.Section>

        <AppShell.Section mt="md">
          {mode === "single" ? (
            <Card withBorder radius="md" p="md">
              <Text size="sm" fw={700}>Need many codes?</Text>
              <Text size="xs" c="dimmed" mt={4} mb="sm">
                Generate a whole batch from a spreadsheet and export it as a ZIP in one click.
              </Text>
              <Button
                fullWidth
                size="xs"
                variant="default"
                rightSection={<IconArrowRight size={14} />}
                onClick={() => { setMode("batch"); closeNav(); }}
              >
                Multiple Codes
              </Button>
            </Card>
          ) : (
            <Card withBorder radius="md" p="md">
              <Text size="sm" fw={700}>Just one code?</Text>
              <Text size="xs" c="dimmed" mt={4} mb="sm">
                Fill in a single form and tune it with a live preview.
              </Text>
              <Button
                fullWidth
                size="xs"
                variant="default"
                rightSection={<IconArrowRight size={14} />}
                onClick={() => { setMode("single"); closeNav(); }}
              >
                Single code
              </Button>
            </Card>
          )}
        </AppShell.Section>
      </AppShell.Navbar>

      <AppShell.Main>
        <Container size={1400} py="lg">
          {mode === "batch" ? (
            // La clé remonte le composant à chaque changement de type depuis la
            // sidebar : des lignes importées pour un autre type n'ont plus de sens.
            <BatchMode
              key={type}
              type={type}
              appearance={appearance}
              onAppearanceChange={setAppearance}
            />
          ) : (
            <Stack gap="lg">
              <div className="qr-single-grid">
                {/* Formulaire et réglages dans la même colonne : voir le
                    commentaire de .qr-single-grid dans globals.css. */}
                <Stack gap="lg" style={{ minWidth: 0 }}>
                  <Card withBorder radius="md" p="md">
                    <Stack gap="md">
                      <Group justify="space-between" align="flex-start">
                        {/* Le type et sa description sont déjà dans l'en-tête. */}
                        <Title order={5}>Details</Title>
                        <Badge color={canRender ? "blue" : "red"}>
                          {payload ? `${bytes} / ${capacity} bytes` : "empty"}
                        </Badge>
                      </Group>
                      <TypeForm data={formData} onChange={setFormData} />
                    </Stack>
                  </Card>

                  <Card withBorder radius="md" p="md">
                    <Stack gap="md">
                      <Title order={5}>✣ Appearance</Title>
                      <AppearancePanel value={appearance} onChange={setAppearance} />
                    </Stack>
                  </Card>
                </Stack>

                <div className="qr-sticky-aside">
                  <Stack gap="md" style={{ minWidth: 0 }}>
                    <Group justify="space-between">
                      <SegmentedControl
                        value={previewTab}
                        onChange={(v) => setPreviewTab(v as PreviewTab)}
                        data={[
                          { value: "qr", label: "QR Code" },
                          { value: "raw", label: "Raw Code" },
                        ]}
                      />
                      <Group gap="xs">
                        {canShare && (
                          <ActionIcon
                            variant="default"
                            radius="xl"
                            onClick={handleShare}
                            disabled={!payload}
                            aria-label="Share QR code"
                          >
                            <IconShare size={16} />
                          </ActionIcon>
                        )}
                        {canRender && (
                          <ThemeIcon color="green" variant="light" radius="xl" aria-label="Payload is ready">
                            <IconCheck size={16} />
                          </ThemeIcon>
                        )}
                      </Group>
                    </Group>

                    {previewTab === "raw" ? (
                      <Card withBorder radius="md" p="md">
                        <Textarea readOnly rows={14} value={payload} ff="monospace" styles={{ input: { fontSize: 12 } }} />
                      </Card>
                    ) : (
                      <QrPreview payload={payload} appearance={appearance} />
                    )}

                    {/* Les actions accompagnent l'aperçu plutôt que l'en-tête :
                        elles restent à portée pendant tout le défilement. */}
                    <Stack gap="xs">
                      <Button
                        onClick={handleDownload}
                        disabled={busy || !canRender}
                        loading={busy}
                        leftSection={<IconDownload size={16} />}
                        fullWidth
                      >
                        Export PNG
                      </Button>
                      <Group grow gap="xs">
                        <Button
                          variant="outline"
                          onClick={handleCopyImage}
                          disabled={!canRender}
                          leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                        >
                          Copy PNG
                        </Button>
                        <Button
                          variant="outline"
                          onClick={handleCopyRaw}
                          disabled={!payload}
                          leftSection={copied ? <IconCheck size={14} /> : <IconCopy size={14} />}
                        >
                          Copy raw
                        </Button>
                      </Group>
                    </Stack>
                  </Stack>
                </div>
              </div>
            </Stack>
          )}
        </Container>

        <Box py="md" ta="center" style={{ borderTop: "1px solid var(--mantine-color-default-border)" }}>
          <Container size={1400}>
            <Text size="xs" c="dimmed">
              QR Studio · Mantine v9 · encodings: URL, Text, Email (mailto:), Phone/SMS (tel:/smsto:), Wi-Fi (WIFI:), Location (geo:), Calendar (VEVENT), Person (vCard 3.0), Social links · PNG export
            </Text>
          </Container>
        </Box>
      </AppShell.Main>
    </AppShell>
  );
}
