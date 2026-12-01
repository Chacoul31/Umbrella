Umbrella
Assistant de chat qui tourne entièrement dans le navigateur : le modèle
est exécuté en WebGPU par
onnxruntime-web. Aucune donnée n'est envoyée à un service de chat : les conversations restent dans le `localStorage` du navigateur.
L'application est un seul fichier React (`Umbrella.jsx`). Un petit serveur Node (plugins Vite, sans dépendance supplémentaire)
fournit la recherche web, le téléchargement du modèle et l'exécution de code. 
Fonctionnalités
Chat local en streaming, avec affichage du raisonnement (`<think>`) repliable.
Recherche web (bouton 🌐, désactivé par défaut) : le serveur classe la question, cherche, lit les pages, classe les paragraphes
(BM25) et donne au modèle un contexte court avec ses sources. Sans le bouton, le modèle répond seul.
Calculs exacts : arithmétique, dérivées, algèbre linéaire (matrices, valeurs propres) en rationnels exacts, sans passer par le modèle.
Exécution de code JavaScript (bouton ▶ sous les blocs `js`) dans un bac à sable Node. Désactivée par défaut.
Mémoire durable : faits retenus sur l'utilisateur, consultables et effaçables dans le panneau Mémoire.
Point de contrôle de conversation : un état de la conversation construit sans le modèle, pour qu'il ne perde pas le fil.
Pont Telegram : discutez avec le modèle chargé dans l'onglet Umbrella, en streaming, depuis Telegram.
Thèmes, taille de police, import/export de conversations, impression, lecture vocale.

