import { addGroup, deleteGroup, removeGroupMember, updateGroup } from '../utils/groupFirestore';
import { updateUserProfile } from '../utils/userManagement';
import { getInspirationListSettings } from '../utils/customLists';
import useVersuch from './useVersuch';

/**
 * Listen anlegen, ändern und löschen, dazu die beiden Standardlisten im eigenen Profil: Inspirationssammlung (dorthin gehen Importe von
 * Webseiten) und Alltagsklassiker.
 *
 * @param {object} currentUser
 * @param {function(object): void} aendereNutzer - übernimmt gespeicherte Felder des eigenen Profils
 * @param {object} daten - aus useAppDaten
 * @param {object} nav - aus useNavigation
 */
export default function useListenAktionen(currentUser, aendereNutzer, { groups, privateLists, setGroups }, { oeffne }) {
  const versuche = useVersuch();
  const schliesse = () => oeffne({ selectedGroup: null, isPrivateListSettingsTabOpen: false });
  const legeListeAn = (liste) => addGroup({ memberRoles: {}, ...liste }, currentUser.id);

  /** @returns {Promise<boolean>} */
  const speichereStandardlisten = async (felder) => {
    const { success } = await updateUserProfile(currentUser.id, { ...currentUser, ...felder });
    if (success) aendereNutzer(felder);
    return success;
  };

  /** Eine interaktive Liste braucht eine Zielliste; „Neue Liste“ im Dialog legt sie gleich mit an */
  const zielliste = async ({ listKind, newTargetListName, targetListId }, memberIds) => {
    if (listKind !== 'interactive' || !newTargetListName) return targetListId;
    return (await legeListeAn({ name: newTargetListName, memberIds, listKind: 'classic' })).id;
  };

  return {
    zeige: (liste) => oeffne({ selectedGroup: liste }),
    schliesse,

    legeAn: (eingaben) => versuche('fehlerGruppeErstellen', async () => {
      const { newTargetListName, selfTargetList, ...liste } = eingaben;
      const targetListId = await zielliste(eingaben, liste.memberIds);
      const neu = await legeListeAn({ ...liste, ...(targetListId ? { targetListId } : {}) });
      // Ist die Liste ihr eigenes Ziel, steht die ID dafür erst jetzt fest
      if (liste.listKind === 'interactive' && selfTargetList) await updateGroup(neu.id, { targetListId: neu.id });
    }),

    aendere: (groupId, felder) => versuche('fehlerGruppeAktualisieren', () => updateGroup(groupId, felder)),

    /** Name, Beschreibung und Art aus dem Dialog „Liste bearbeiten“ */
    aendereEigenschaften: (groupId, eingaben) => versuche('fehlerListeBearbeiten', async () => {
      const bisher = groups.find((g) => g.id === groupId);
      const targetListId = await zielliste(eingaben, bisher ? bisher.memberIds : [currentUser.id]);
      const felder = {
        name: eingaben.name,
        listKind: eingaben.listKind,
        ...('description' in eingaben ? { description: eingaben.description } : {}),
        targetListId: (eingaben.listKind === 'interactive' && targetListId) || null,
      };
      await updateGroup(groupId, felder);
      setGroups((alle) => alle.map((g) => (g.id === groupId ? { ...g, ...felder } : g)));
    }),

    // Läuft nach der Frist zum Rückgängigmachen, auch wenn die Ansicht der Liste schon zu ist (useUndoableDelete)
    entferneMitglied: (groupId, userId) => versuche('fehlerGruppeAktualisieren', () => removeGroupMember(groupId, userId)),

    loesche: (groupId) => versuche('fehlerGruppeLoeschen', async () => {
      await deleteGroup(groupId);
      schliesse();
    }),

    /**
     * Legt eine Inspirationssammlung samt Zielliste an, mit den Namen aus den Einstellungen. Die Zielliste wird zu den Alltagsklassikern,
     * außer es ist schon eine Liste dafür ausgewählt, die es noch gibt.
     */
    legeInspirationAn: () => versuche('fehlerInspirationAnlegen', async () => {
      const namen = await getInspirationListSettings();
      const memberIds = [currentUser.id];
      const ziel = await legeListeAn({
        name: namen.inspirationTargetListName,
        description: namen.inspirationTargetListDescription,
        memberIds,
        listKind: 'classic',
      });
      const inspiration = await legeListeAn({
        name: namen.inspirationListName,
        description: namen.inspirationListDescription,
        memberIds,
        listKind: 'interactive',
        targetListId: ziel.id,
      });
      const hatKlassiker = privateLists.some((g) => g.id === currentUser.defaultEverydayClassicsListId);
      await speichereStandardlisten({
        defaultWebImportListId: inspiration.id,
        ...(hatKlassiker ? {} : { defaultEverydayClassicsListId: ziel.id }),
      });
    }),

    /** Nimmt eine vorhandene Liste als Inspirationssammlung. Wer zu ihrer Zielliste gehört, bekommt diese gleich als Alltagsklassiker. */
    nimmAlsInspiration: (listId) => versuche('fehlerInspirationHinterlegen', async () => {
      const zielId = groups.find((g) => g.id === listId)?.targetListId;
      await speichereStandardlisten({
        defaultWebImportListId: listId,
        ...(zielId ? { defaultEverydayClassicsListId: privateLists.some((g) => g.id === zielId) ? zielId : '' } : {}),
      });
    }),

    /** @returns {Promise<boolean>} ob es gespeichert ist */
    nimmAlsAlltagsklassiker: (listId) => speichereStandardlisten({ defaultEverydayClassicsListId: listId || '' }),
  };
}
