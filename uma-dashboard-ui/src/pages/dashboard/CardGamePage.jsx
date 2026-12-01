import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import useVisiblePolling from "../../hooks/useVisiblePolling";
import CardTable from "../../components/tcg/CardTable";
import DeckSelect from "../../components/tcg/DeckSelect";
import {
  confirmLoadout,
  createRoom,
  getRoom,
  joinRoom,
  leaveRoom,
  listRooms,
  loadTcgData,
  startRoom,
} from "../../api/tcgApi";
import useTcgSocket from "../../hooks/useTcgSocket";
import { createDeckInstance, createTrainerCard } from "../../data/tcgRuntime";
import TcgDeckSelectOnline from "../tcg/TcgDeckSelectOnline";
import TcgLobbyPage from "../tcg/TcgLobbyPage";
import TcgOnlineBoardPage from "../tcg/TcgOnlineBoardPage";
import TcgRoomPage from "../tcg/TcgRoomPage";
import "../../styles/tcgPage.css";
import "../../styles/tcgTheme.css";

function setupPlayer(playerId, playerName, deck, trainerId, cardsById) {
  const deckInstance = createDeckInstance(deck, playerId, cardsById);
  const trainerCard = createTrainerCard(playerId, trainerId, cardsById);

  return {
    id: playerId,
    name: playerName,
    deckId: deck.id,
    deckName: deck.name,
    trainerId,
    trainerCard,
    carrotCounter: 0,
    zones: {
      hand: deckInstance.slice(0, 5),
      life: deckInstance.slice(5, 10),
      deck: deckInstance.slice(10),
      field: [{ ...trainerCard, fieldX: 18, fieldY: 18 }],
      discard: [],
      carrot: [],
      expel: [],
    },
  };
}

export default function CardGamePage({
  fullscreen = false,
  onBackToDashboard,
  username = "Unknown",
  userId = "",
  avatarUrl = "",
}) {
  const [tcgData, setTcgData] = useState({
    cards: {},
    decks: [],
    trainers: [],
  });
  const [dataLoading, setDataLoading] = useState(true);
  const deckMap = useMemo(
    () => new Map(tcgData.decks.map((deck) => [deck.id, deck])),
    [tcgData.decks]
  );
  const defaultTrainerId = tcgData.trainers[0]?.id || "UMT-001";
  const [mode, setMode] = useState("online");
  const [selections, setSelections] = useState({
    player1: { deckId: "", trainerId: "" },
    player2: { deckId: "", trainerId: "" },
  });
  const [players, setPlayers] = useState(null);
  const [rooms, setRooms] = useState([]);
  const [room, setRoom] = useState(null);
  const [loadingRooms, setLoadingRooms] = useState(false);
  const [creatingRoom, setCreatingRoom] = useState(false);
  const [joiningRoomId, setJoiningRoomId] = useState("");
  const [onlineError, setOnlineError] = useState("");
  const createRoomRequestRef = useRef(null);
  const joinRoomRequestRef = useRef(null);

  const playerPayload = useMemo(
    () => ({
      user_id: String(userId),
      username,
      avatar_url: avatarUrl || "",
    }),
    [avatarUrl, userId, username]
  );

  useEffect(() => {
    let mounted = true;
    loadTcgData()
      .then((data) => {
        if (!mounted) return;
        setTcgData(data);
      })
      .catch((err) => {
        if (mounted) setOnlineError(String(err.message || err));
      })
      .finally(() => {
        if (mounted) setDataLoading(false);
      });

    return () => {
      mounted = false;
    };
  }, []);

  const handleRoomState = useCallback((nextRoom) => {
    setRoom(nextRoom);
  }, []);

  const { status: socketStatus, sendAction } = useTcgSocket({
    roomId: room?.room_id,
    userId,
    onRoomState: handleRoomState,
  });

  const refreshRooms = useCallback(async () => {
    try {
      setLoadingRooms(true);
      setOnlineError("");
      const data = await listRooms();
      setRooms(data.rooms || []);
    } catch (err) {
      setOnlineError(String(err.message || err));
    } finally {
      setLoadingRooms(false);
    }
  }, []);

  useEffect(() => {
    if (mode === "online" && !room) refreshRooms();
  }, [mode, refreshRooms, room]);

  // Fallback polling only while the socket is down and the tab is visible.
  const pollRoom = useCallback(async () => {
    if (!room?.room_id || !userId) return;
    try {
      setRoom(await getRoom(room.room_id, userId));
    } catch (err) {
      setOnlineError(String(err.message || err));
    }
  }, [room?.room_id, userId]);

  useVisiblePolling(pollRoom, 2500, Boolean(room?.room_id && userId && socketStatus !== "open"));

  const handleCreateRoom = async () => {
    if (createRoomRequestRef.current) return;
    try {
      setOnlineError("");
      setCreatingRoom(true);
      const request = createRoom(playerPayload);
      createRoomRequestRef.current = request;
      setRoom(await request);
    } catch (err) {
      setOnlineError(String(err.message || err));
    } finally {
      createRoomRequestRef.current = null;
      setCreatingRoom(false);
    }
  };

  const handleJoinRoom = async (roomId) => {
    if (room?.room_id === roomId || joinRoomRequestRef.current) return;
    try {
      setOnlineError("");
      setJoiningRoomId(roomId);
      const request = joinRoom(roomId, playerPayload);
      joinRoomRequestRef.current = request;
      setRoom(await request);
    } catch (err) {
      setOnlineError(String(err.message || err));
    } finally {
      joinRoomRequestRef.current = null;
      setJoiningRoomId("");
    }
  };

  const handleLeaveRoom = async () => {
    if (room) {
      try {
        await leaveRoom(room.room_id, playerPayload);
      } catch {
        // Leaving the screen should still work if the room was already gone.
      }
    }
    setRoom(null);
    refreshRooms();
  };

  const handleStartOnlineGame = async () => {
    if (!room) return;
    try {
      setRoom(await startRoom(room.room_id, playerPayload));
    } catch (err) {
      setOnlineError(String(err.message || err));
    }
  };

  const handleConfirmLoadout = async (deckId, trainerId) => {
    if (!room) return;
    try {
      setRoom(await confirmLoadout(room.room_id, userId, deckId, trainerId));
    } catch (err) {
      setOnlineError(String(err.message || err));
    }
  };

  const handleConfirmDeck = async (deckId) => {
    await handleConfirmLoadout(deckId, defaultTrainerId);
  };

  const handleSelectDeck = (playerId, deckId) => {
    setSelections((prev) => ({
      ...prev,
      [playerId]: {
        ...prev[playerId],
        deckId,
        trainerId: prev[playerId]?.trainerId || defaultTrainerId,
      },
    }));
  };

  const handleSelectTrainer = (playerId, trainerId) => {
    setSelections((prev) => ({
      ...prev,
      [playerId]: { ...prev[playerId], trainerId },
    }));
  };

  const handleStartPractice = () => {
    const player1Deck = deckMap.get(selections.player1.deckId);
    const player2Deck = deckMap.get(selections.player2.deckId);
    if (!player1Deck || !player2Deck) return;

    setPlayers({
      player1: setupPlayer(
        "player1",
        "Player 1",
        player1Deck,
        selections.player1.trainerId || defaultTrainerId,
        tcgData.cards
      ),
      player2: setupPlayer(
        "player2",
        "Player 2",
        player2Deck,
        selections.player2.trainerId || defaultTrainerId,
        tcgData.cards
      ),
    });
  };

  const backButton = fullscreen && (
    <button type="button" className="tcg-back-home" onClick={onBackToDashboard}>
      Back
    </button>
  );

  if (mode === "online") {
    if (!room) {
      return (
        <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
          {backButton}
          <TcgLobbyPage
            rooms={rooms}
            loading={loadingRooms}
            creating={creatingRoom}
            joiningRoomId={joiningRoomId}
            error={onlineError}
            onRefresh={refreshRooms}
            onCreateRoom={handleCreateRoom}
            onJoinRoom={handleJoinRoom}
            onPractice={() => setMode("practice")}
          />
        </div>
      );
    }

    if (room.phase === "waiting") {
      return (
        <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
          {backButton}
          <TcgRoomPage
            room={room}
            userId={userId}
            onStart={handleStartOnlineGame}
            onLeave={handleLeaveRoom}
          />
        </div>
      );
    }

    if (room.phase === "deck_select") {
      return (
        <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
          {backButton}
          <TcgDeckSelectOnline
            room={room}
            myPlayerId={room.my_player_id}
            decks={tcgData.decks}
            cardsById={tcgData.cards}
            trainers={tcgData.trainers}
            error={onlineError}
            onConfirmDeck={handleConfirmDeck}
            onConfirmLoadout={handleConfirmLoadout}
            onLeave={handleLeaveRoom}
          />
        </div>
      );
    }

    if (room.phase === "in_game") {
      return (
        <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
          <TcgOnlineBoardPage
            room={room}
            cardsById={tcgData.cards}
            sendAction={sendAction}
            onLeave={handleLeaveRoom}
          />
        </div>
      );
    }
  }

  if (!players) {
    if (dataLoading) {
      return (
        <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
          {backButton}
          <div className="tcg-online-shell">Loading TCG data...</div>
        </div>
      );
    }

    return (
      <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
        {backButton}
        <button
          type="button"
          className="tcg-practice-back"
          onClick={() => setMode("online")}
        >
          Online Lobby
        </button>
        <DeckSelect
          decks={tcgData.decks}
          cardsById={tcgData.cards}
          trainers={tcgData.trainers}
          selections={selections}
          onSelectDeck={handleSelectDeck}
          onSelectTrainer={handleSelectTrainer}
          onStartGame={handleStartPractice}
        />
      </div>
    );
  }

  return (
    <div className={fullscreen ? "tcg-fullscreen-page" : undefined}>
      {backButton}
      <CardTable
        players={players}
        setPlayers={setPlayers}
        onResetToDeckSelect={() => setPlayers(null)}
      />
    </div>
  );
}
