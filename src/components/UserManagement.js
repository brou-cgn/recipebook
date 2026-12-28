import React, { useState, useEffect, useRef } from 'react';
import './ModalOverlay.css';
import './UserManagement.css';
import { 
  getUsers, 
  updateUserRole,
  getAdminCount, 
  updateUserName, 
  setTemporaryPassword,
  validatePassword,
  deleteUser,
  getUserAiOcrScanCount,
  updateUserHidden,
  ROLES,
  getRoleDisplayName,
  getRolePermissions,
  ROLE_PERMISSIONS_DEFAULT,
  updateRolePermission
} from '../utils/userManagement';
import { initializeRecipeCounts } from '../utils/recipeFirestore';
import Button from './Button';
import DialogHuelle from './DialogHuelle';

const ROLE_PERMISSION_COLUMNS = [
  { key: 'settingsAccess', label: 'Einstellungen', name: 'Einstellungen' },
  { key: 'fotoscan', label: 'Fotoscan', name: 'Fotoscan' },
  { key: 'webimport', label: 'Webimport', name: 'Webimport' },
  { key: 'appCalls', label: 'App-Aufrufe', name: 'App-Aufrufe' },
  { key: 'appCallsMenu', label: 'Menüpunkt', name: 'App-Aufrufe Menüpunkt' },
  { key: 'recipeImport', label: 'Rezepteimport', name: 'Rezepteimport' },
  { key: 'deleteRating', label: 'Bew. löschen', name: 'Bewertungs-/Kochdatum-Löschen' },
  { key: 'abortCalc', label: 'NW-Abbruch', name: 'Nährwert-Abbruch' },
  { key: 'sortCarousel', label: 'Sortier-Karussell', name: 'Sortier-Karussell' },
  { key: 'editLists', label: 'Listen bearbeiten', name: 'Listen bearbeiten' },
  { key: 'tagesmenuTestmode', label: 'Testmodus Tagesmenü', name: 'Testmodus Tagesmenü' },
  { key: 'themeToggle', label: 'Erscheinungsbild', name: 'Erscheinungsbild' },
  { key: 'printRecipe', label: 'Drucken', name: 'Drucken' },
  { key: 'recipeIndex', label: 'Rezeptindex', name: 'Rezeptindex' },
  { key: 'startseite', label: 'Startseite', name: 'Startseite' },
  { key: 'kuecheFab', label: 'Küche-FAB', name: 'Küche-FAB' },
  { key: 'onboardingTestmode', label: 'Onboarding-Testmodus', name: 'Onboarding-Testmodus' },
  { key: 'addTutorial', label: 'Tutorial anlegen', name: 'Tutorial anlegen (Longpress)' },
  { key: 'editTutorial', label: 'Tutorial bearbeiten', name: 'Tutorial bearbeiten (Longpress)' },
  { key: 'fuerDichEntdeckt', label: 'Für dich entdeckt', name: 'Für dich entdeckt (Startseiten-Kachel)' },
  { key: 'follow', label: 'Follow', name: 'Follow (Mitgliedern folgen)' },
  { key: 'eventplanung', label: 'Eventplanung', name: 'Eventplanung (Kachel Chefkoch & mehr)' },
  { key: 'versionDictation', label: 'Version diktieren', name: 'Version per Beschreibung/Diktat erstellen' },
  { key: 'parallelKochen', label: 'Parallel kochen', name: 'Parallel kochen (mehrere Rezepte im Kochmodus)' },
  { key: 'weinprofilEinblick', label: 'Weinprofil-Einblick', name: 'Weinprofil-Einblick (Einschätzung und Punkte im Wein-Sheet)' },
  { key: 'sprachwahl', label: 'Sprachwahl', name: 'Sprachwahl (Sprache in den persönlichen Daten und im Menü)' },
];

function UserManagement({ onBack, currentUser, allUsers = [] }) {
  const [users, setUsers] = useState(allUsers);
  const [message, setMessage] = useState({ text: '', type: '' }); // 'success' or 'error'
  const [editingUser, setEditingUser] = useState(null);
  const [editForm, setEditForm] = useState({ vorname: '', nachname: '' });
  const [passwordResetUser, setPasswordResetUser] = useState(null);
  const [tempPassword, setTempPassword] = useState('');
  const [passwordError, setPasswordError] = useState('');
  const [roleEditUser, setRoleEditUser] = useState(null);
  const [selectedRole, setSelectedRole] = useState('');
  const [deleteConfirmUser, setDeleteConfirmUser] = useState(null);
  const [adminCount, setAdminCount] = useState(0);
  const [aiOcrScanCounts, setAiOcrScanCounts] = useState({});
  const [rolePermissions, setRolePermissions] = useState(null);
  const [recalculatingRecipeCounts, setRecalculatingRecipeCounts] = useState(false);
  // Track whether users have been loaded from Firestore at least once
  const firestoreLoadedRef = useRef(false);

  useEffect(() => {
    loadUsers();
    loadRolePermissions();
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync with allUsers prop when it changes and Firestore hasn't provided data yet
  useEffect(() => {
    if (allUsers.length > 0 && !firestoreLoadedRef.current) {
      setUsers(allUsers);
    }
  }, [allUsers]);

  const loadUsers = async () => {
    const fetchedUsers = await getUsers();
    // Determine which users to display: Firestore data if available, otherwise allUsers fallback
    const usersToDisplay = fetchedUsers.length > 0 ? fetchedUsers : allUsers;
    if (fetchedUsers.length > 0) {
      firestoreLoadedRef.current = true;
    }
    setUsers(usersToDisplay);
    const count = await getAdminCount();
    setAdminCount(count);
    // Load daily AI-OCR scan counts for all displayed users
    const counts = {};
    await Promise.all(usersToDisplay.map(async (user) => {
      counts[user.id] = await getUserAiOcrScanCount(user.id);
    }));
    setAiOcrScanCounts(counts);
  };

  // Counts are kept current on every recipe add/delete; this repairs drift.
  // Reads all recipes and users, so it runs only on request.
  const handleRecalculateRecipeCounts = async () => {
    setRecalculatingRecipeCounts(true);
    try {
      const corrected = await initializeRecipeCounts();
      await loadUsers();
      setMessage({
        text: corrected === 0
          ? 'Alle Rezeptzähler stimmen.'
          : `${corrected} Rezeptzähler korrigiert.`,
        type: 'success'
      });
    } catch {
      setMessage({ text: 'Rezeptzähler konnten nicht neu berechnet werden.', type: 'error' });
    } finally {
      setRecalculatingRecipeCounts(false);
    }
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const loadRolePermissions = async () => {
    const perms = await getRolePermissions();
    setRolePermissions(perms);
  };

  const handleToggleRolePermission = async (role, feature, currentValue) => {
    const result = await updateRolePermission(role, feature, !currentValue);
    if (result.success) {
      await loadRolePermissions();
      setMessage({ text: result.message, type: 'success' });
    } else {
      setMessage({ text: result.message, type: 'error' });
    }
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const handleRoleChange = async (userId, newRole) => {
    const result = await updateUserRole(userId, newRole);
    
    if (result.success) {
      await loadUsers();
      setMessage({ text: result.message, type: 'success' });
      setRoleEditUser(null);
      setSelectedRole('');
    } else {
      setMessage({ text: result.message, type: 'error' });
    }
    
    // Clear message after 3 seconds
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const handleOpenRoleEdit = (user) => {
    setRoleEditUser(user);
    setSelectedRole(user.role);
  };

  const handleCancelRoleEdit = () => {
    setRoleEditUser(null);
    setSelectedRole('');
  };

  const handleDeleteUser = async (userId) => {
    const result = await deleteUser(userId);
    
    if (result.success) {
      await loadUsers();
      setMessage({ text: result.message, type: 'success' });
      setDeleteConfirmUser(null);
    } else {
      setMessage({ text: result.message, type: 'error' });
      setDeleteConfirmUser(null);
    }
    
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const handleOpenDeleteConfirm = (user) => {
    setDeleteConfirmUser(user);
  };

  const handleCancelDelete = () => {
    setDeleteConfirmUser(null);
  };

  const handleToggleHidden = async (user) => {
    const newValue = !user.versteckt;
    const result = await updateUserHidden(user.id, newValue);
    if (result.success) {
      await loadUsers();
      setMessage({ text: result.message, type: 'success' });
    } else {
      setMessage({ text: result.message, type: 'error' });
    }
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const handleEditUser = (user) => {
    setEditingUser(user);
    setEditForm({ vorname: user.vorname, nachname: user.nachname });
  };

  const handleSaveEdit = async () => {
    const result = await updateUserName(editingUser.id, editForm.vorname, editForm.nachname);
    
    if (result.success) {
      await loadUsers();
      setMessage({ text: result.message, type: 'success' });
      setEditingUser(null);
      setEditForm({ vorname: '', nachname: '' });
    } else {
      setMessage({ text: result.message, type: 'error' });
    }
    
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const handleCancelEdit = () => {
    setEditingUser(null);
    setEditForm({ vorname: '', nachname: '' });
  };

  const handleOpenPasswordReset = (user) => {
    setPasswordResetUser(user);
    setTempPassword('');
    setPasswordError('');
  };

  const handleSetTemporaryPassword = async () => {
    // Validate password
    const validation = validatePassword(tempPassword);
    if (!validation.valid) {
      setPasswordError(validation.message);
      return;
    }

    const result = await setTemporaryPassword(passwordResetUser.id, tempPassword);
    
    if (result.success) {
      setMessage({ text: result.message, type: 'success' });
      setPasswordResetUser(null);
      setTempPassword('');
      setPasswordError('');
    } else {
      setPasswordError(result.message);
    }
    
    setTimeout(() => setMessage({ text: '', type: '' }), 3000);
  };

  const handleCancelPasswordReset = () => {
    setPasswordResetUser(null);
    setTempPassword('');
    setPasswordError('');
  };

  return (
    <div className="user-management-container">
      <div className="user-management-header">
        <h2>Benutzerverwaltung</h2>
      </div>

      <div className="user-management-content">
        {message.text && (
          <div className={`message ${message.type}`}>
            {message.text}
          </div>
        )}
        <p className="info-text">
          Hier können Sie alle registrierten Benutzerkonten einsehen und Berechtigungen verwalten.
        </p>
        
        <div className="permissions-info">
          <h3>Berechtigungshierarchie:</h3>
          <ul>
            <li><strong>Administrator:</strong> Vollzugriff - kann alle Rezepte bearbeiten und löschen, Benutzer verwalten. Beinhaltet alle anderen Berechtigungen.</li>
            <li><strong>Moderator:</strong> Alle Berechtigungen von "Bearbeiten". Kann zusätzlich Listen &amp; Kategorien in den Einstellungen pflegen.</li>
            <li><strong>Bearbeiten:</strong> Kann eigene Rezepte bearbeiten und kommentieren. Beinhaltet Kommentieren und Lesen.</li>
            <li><strong>Kommentieren:</strong> Kann Rezepte kommentieren (zukünftige Funktion). Beinhaltet Lesen.</li>
            <li><strong>Lesen:</strong> Kann Rezepte nur ansehen.</li>
            <li><strong>Gast:</strong> Temporärer Zugriff nur zum Lesen.</li>
          </ul>
        </div>

        <div className="role-permissions-section">
          <h3>Funktionen nach Berechtigung</h3>
          <p className="info-text">Legen Sie hier fest, welche Berechtigungsgruppen Zugriff auf Einstellungen, Fotoscan, Webimport, App-Aufrufe (Daten), App-Aufrufe (Menüpunkt), Rezepteimport, Bewertungs-Löschen, Nährwert-Abbruch, Sortier-Karussell, Listen bearbeiten, Testmodus Tagesmenü, Erscheinungsbild, Rezept drucken, Rezeptindex, Startseite, Küche-FAB, Onboarding-Testmodus, Tutorial anlegen, Tutorial bearbeiten, Für dich entdeckt und Version diktieren haben.</p>
          <p className="info-text">„Tutorial anlegen“ schaltet den langen Druck auf „Rezept hinzufügen“ frei („Neues Tutorial hinzufügen“), „Tutorial bearbeiten“ den langen Druck auf eine Tutorialkarte. Ohne die Berechtigung bleibt die kurze Geste (Rezept anlegen bzw. Video abspielen) unverändert.</p>
          <p className="info-text">„Für dich entdeckt“ blendet die gleichnamige Kachel auf der Startseite ein und legt für die Nutzer der Rolle eine persönliche interaktive Liste „Für dich entdeckt“ an (Zielliste: ihre Alltagsklassiker-Liste). Ohne die Berechtigung sind Kachel und Liste ausgeblendet.</p>
          <p className="info-text">„Version diktieren“ schaltet bei „Eigene Version erstellen“ einen Vorschritt frei: Du beschreibst (tippen oder diktieren), was du anders gemacht hast, die KI arbeitet es ins Rezept ein, und du kontrollierst das Ergebnis im Formular. Dasselbe gilt beim Bearbeiten eines Rezepts auf dem Handy: Solange nichts geändert ist, startet der runde Button unten rechts (Bearbeiten statt Speichern) diesen Schritt für das aktuelle Rezept.</p>
          <p className="info-text">„Weinprofil-Einblick“ zeigt im Sheet „Wein dazu“ eines Rezepts aufklappbar, wie die KI das Gericht eingeschätzt hat (Rolle, Hauptzutat, Zubereitung, Sauce, Intensität, Geschmackswerte, Konfidenz) und wie die Punkte der fünf besten Weinstile zustande kommen. Mit „Werte kopieren“ lassen sich die Werte als Testfall weitergeben. Die Werte stehen ohnehin im Rezept, es ist nur eine Anzeige.</p>
          <p className="info-text">Damit das Indexfeld im Rezept sichtbar ist, muss die Berechtigung „Rezeptindex“ für die jeweilige Rolle aktiviert sein.</p>
          <div className="role-permissions-table-container">
            <table className="role-permissions-table">
              <thead>
                <tr>
                  <th>Funktion</th>
                  {[ROLES.ADMIN, ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].map((role) => (
                    <th key={role}>
                      <span className={`role-badge role-${role}`}>
                        {getRoleDisplayName(role)}
                      </span>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {ROLE_PERMISSION_COLUMNS.map(({ key, label, name }) => (
                  <tr key={key}>
                    <td>{label}</td>
                    {[ROLES.ADMIN, ROLES.MODERATOR, ROLES.EDIT, ROLES.COMMENT, ROLES.READ].map((role) => {
                      const perms = rolePermissions?.[role] || ROLE_PERMISSIONS_DEFAULT[role];
                      return (
                        <td key={role}>
                          <button
                            className={`permission-toggle ${perms[key] ? 'active' : ''}`}
                            onClick={() => handleToggleRolePermission(role, key, perms[key])}
                            title={perms[key] ? `${name} deaktivieren` : `${name} aktivieren`}
                          >
                            {perms[key] ? '✓' : '✗'}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
        
        {users.length === 0 ? (
          <div className="empty-state">
            <p>Keine Benutzer vorhanden.</p>
          </div>
        ) : (
          <div className="users-table-container">
            <table className="users-table">
              <thead>
                <tr>
                  <th>Vorname</th>
                  <th>Nachname</th>
                  <th>E-Mail</th>
                  <th>Registriert am</th>
                  <th>Berechtigung</th>
                  <th title="KI-OCR Scans heute (reset 0 Uhr MEZ)">KI-OCR heute</th>
                  <th>Rezepte</th>
                  <th title="Versteckt in Auswahllisten">Versteckt</th>
                  <th>Aktionen</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr key={user.id} className={user.id === currentUser?.id ? 'current-user' : ''}>
                    <td>{user.vorname}</td>
                    <td>{user.nachname}</td>
                    <td>{user.email}</td>
                    <td>{new Date(user.createdAt).toLocaleDateString('de-DE')}</td>
                    <td>
                      <span className={`role-badge role-${user.role}`}>
                        {getRoleDisplayName(user.role)}
                      </span>
                    </td>
                    <td>{aiOcrScanCounts[user.id] ?? 0}</td>
                    <td>{user.recipe_count ?? 0}</td>
                    <td>
                      <Button
                        className="user-row-action"
                        onClick={() => handleToggleHidden(user)}
                        title={user.versteckt ? 'Benutzer einblenden' : 'Benutzer verstecken'}
                        aria-pressed={Boolean(user.versteckt)}
                      >
                        {user.versteckt ? 'Ja' : 'Nein'}
                      </Button>
                    </td>
                    <td>
                      <div className="action-buttons">
                        <Button className="user-row-action" onClick={() => handleEditUser(user)} title="Name bearbeiten">
                          Name
                        </Button>
                        <Button className="user-row-action" onClick={() => handleOpenRoleEdit(user)} title="Berechtigung ändern">
                          Rolle
                        </Button>
                        <Button className="user-row-action" onClick={() => handleOpenPasswordReset(user)} title="Temporäres Passwort setzen">
                          Passwort
                        </Button>
                        <Button
                          variant="danger-quiet"
                          className="user-row-action"
                          onClick={() => handleOpenDeleteConfirm(user)}
                          title="Benutzer löschen"
                          disabled={user.id === currentUser?.id}
                        >
                          Löschen
                        </Button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        
        <div className="user-stats">
          <div className="stat-item">
            <strong>Gesamt:</strong> {users.length} Benutzer
          </div>
          <div className="stat-item">
            <strong>Administratoren:</strong> {adminCount}
          </div>
          <div className="stat-item">
            <Button onClick={loadUsers} title="KI-OCR Zähler aktualisieren">
              ↻ KI-OCR Zähler aktualisieren
            </Button>
          </div>
          <div className="stat-item">
            <Button
              onClick={handleRecalculateRecipeCounts}
              loading={recalculatingRecipeCounts}
              title="Rezeptanzahl je Benutzer aus allen Rezepten neu berechnen"
            >
              {recalculatingRecipeCounts ? 'Berechnung läuft …' : 'Rezeptzähler neu berechnen'}
            </Button>
          </div>
        </div>
      </div>

      {/* Edit User Modal */}
      {editingUser && (
        <DialogHuelle grundKlasse="modal-overlay" className="modal" titel="Benutzer bearbeiten" onSchliessen={handleCancelEdit} klickDaneben={false}>
          <h3>Benutzer bearbeiten</h3>
          <p className="modal-subtitle">
            E-Mail: {editingUser.email}
          </p>
          <div className="form-group">
            <label>Vorname</label>
            <input
              type="text"
              value={editForm.vorname}
              onChange={(e) => setEditForm({ ...editForm, vorname: e.target.value })}
              placeholder="Vorname"
            />
          </div>
          <div className="form-group">
            <label>Nachname</label>
            <input
              type="text"
              value={editForm.nachname}
              onChange={(e) => setEditForm({ ...editForm, nachname: e.target.value })}
              placeholder="Nachname"
            />
          </div>
          <div className="modal-actions">
            <Button onClick={handleCancelEdit}>
              Abbrechen
            </Button>
            <Button variant="primary" onClick={handleSaveEdit}>
              Speichern
            </Button>
          </div>
        </DialogHuelle>
      )}

      {/* Role Edit Modal */}
      {roleEditUser && (
        <DialogHuelle grundKlasse="modal-overlay" className="modal" titel="Berechtigung ändern" onSchliessen={handleCancelRoleEdit} klickDaneben={false}>
          <h3>Berechtigung ändern</h3>
          <p className="modal-subtitle">
            Benutzer: {roleEditUser.vorname} {roleEditUser.nachname} ({roleEditUser.email})
          </p>
          <p className="modal-info">
            Aktuelle Berechtigung: <strong>{getRoleDisplayName(roleEditUser.role)}</strong>
          </p>
          <div className="form-group">
            <label>Neue Berechtigung</label>
            <select 
              value={selectedRole} 
              onChange={(e) => setSelectedRole(e.target.value)}
              className="role-select"
            >
              {/* GUEST role is not included as it's a temporary role for unauthenticated access */}
              <option value={ROLES.ADMIN}>Administrator</option>
              <option value={ROLES.MODERATOR}>Moderator</option>
              <option value={ROLES.EDIT}>Bearbeiten</option>
              <option value={ROLES.COMMENT}>Kommentieren</option>
              <option value={ROLES.READ}>Lesen</option>
            </select>
          </div>
          <div className="role-description">
            {selectedRole === ROLES.ADMIN && (
              <p>Vollzugriff - kann alle Rezepte bearbeiten und löschen, Benutzer verwalten.</p>
            )}
            {selectedRole === ROLES.MODERATOR && (
              <p>Alle Berechtigungen von "Bearbeiten". Kann zusätzlich Listen &amp; Kategorien in den Einstellungen pflegen.</p>
            )}
            {selectedRole === ROLES.EDIT && (
              <p>Kann eigene Rezepte bearbeiten. Beinhaltet Kommentieren und Lesen.</p>
            )}
            {selectedRole === ROLES.COMMENT && (
              <p>Kann Rezepte kommentieren (zukünftige Funktion). Beinhaltet Lesen.</p>
            )}
            {selectedRole === ROLES.READ && (
              <p>Kann Rezepte nur ansehen.</p>
            )}
          </div>
          <div className="modal-actions">
            <Button onClick={handleCancelRoleEdit}>
              Abbrechen
            </Button>
            <Button
              variant="primary"
              onClick={() => handleRoleChange(roleEditUser.id, selectedRole)}
              disabled={selectedRole === roleEditUser.role}
            >
              Berechtigung ändern
            </Button>
          </div>
        </DialogHuelle>
      )}

      {/* Password Reset Modal */}
      {passwordResetUser && (
        <DialogHuelle grundKlasse="modal-overlay" className="modal" titel="Temporäres Passwort setzen" onSchliessen={handleCancelPasswordReset} klickDaneben={false}>
          <h3>Temporäres Passwort setzen</h3>
          <p className="modal-subtitle">
            Benutzer: {passwordResetUser.vorname} {passwordResetUser.nachname} ({passwordResetUser.email})
          </p>
          <p className="modal-info">
            Der Benutzer wird beim nächsten Login aufgefordert, ein neues Passwort zu vergeben.
          </p>
          <div className="form-group">
            <label>Temporäres Passwort</label>
            <input
              type="password"
              value={tempPassword}
              onChange={(e) => setTempPassword(e.target.value)}
              placeholder="Mindestens 12 Zeichen, Zahl oder Sonderzeichen"
              autoComplete="new-password"
            />
            {passwordError && (
              <div className="field-error">{passwordError}</div>
            )}
          </div>
          <div className="modal-actions">
            <Button onClick={handleCancelPasswordReset}>
              Abbrechen
            </Button>
            <Button variant="primary" onClick={handleSetTemporaryPassword}>
              Passwort setzen
            </Button>
          </div>
        </DialogHuelle>
      )}

      {/* Delete User Confirmation Modal */}
      {deleteConfirmUser && (
        <DialogHuelle grundKlasse="modal-overlay" className="modal modal-danger" rolle="alertdialog" titel="Benutzer löschen" onSchliessen={handleCancelDelete} klickDaneben={false}>
          <h3>Benutzer löschen</h3>
          <p className="modal-subtitle">
            Benutzer: {deleteConfirmUser.vorname} {deleteConfirmUser.nachname} ({deleteConfirmUser.email})
          </p>
          <p className="modal-warning">
            Sind Sie sicher, dass Sie diesen Benutzer löschen möchten? Diese Aktion kann nicht rückgängig gemacht werden.
          </p>
          <p className="modal-subtitle">
            Gelöscht wird alles Private: der Login, Gästeliste, Events und Wichtelrunden (auch laufende), private Menüs,
            nicht öffentliche Rezepte, eigene Listen, Kochtagebuch, Merklisten und Follow-Verbindungen. Eine Liste mit
            anderen Mitgliedern geht an eines von ihnen über. Öffentliche Rezepte und Menüs, Bewertungen und eigene
            Getränke bleiben.
          </p>
          <div className="modal-actions">
            <Button onClick={handleCancelDelete}>
              Abbrechen
            </Button>
            <Button
              variant="danger"
              onClick={() => handleDeleteUser(deleteConfirmUser.id)}
            >
              Benutzer löschen
            </Button>
          </div>
        </DialogHuelle>
      )}
    </div>
  );
}

export default UserManagement;
