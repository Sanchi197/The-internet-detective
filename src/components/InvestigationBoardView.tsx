import { useCallback, useEffect, useState } from 'react';
import {
  Background,
  Controls,
  Handle,
  Position,
  ReactFlow,
  addEdge,
  useEdgesState,
  useNodesState,
  type Connection,
  type Edge,
  type Node,
  type NodeProps,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';
import { Plus, Save } from 'lucide-react';
import { bureauApi } from '../services/api';
import type { BoardNodeData, CaseProgress, CasePublic, GameStatePayload } from '../types/game';
import { soundFx } from '../utils/sound';
import { ContextualTip } from './InvestigationGuidance';

type BoardCardData = {
  label: string;
  subtitle: string;
  kind: BoardNodeData['kind'];
  portraitUrl?: string;
};

function BureauBoardNode({ data }: NodeProps<Node<BoardCardData>>) {
  const accent =
    data.kind === 'suspect'
      ? 'border-[#C29A62]/70 bg-[#15171A]'
      : data.kind === 'evidence'
      ? 'border-[#718A78]/70 bg-[#111514]'
      : 'border-[#B7B5AC]/45 bg-[#181713]';

  return (
    <div className={`px-3.5 py-3 border ${accent} w-60 shadow-2xl relative`}>
      {/* Physical pushpin visual dot */}
      <div
        className={`w-2 h-2 rounded-full mx-auto -mt-4 mb-2 border border-black/70 ${
          data.kind === 'suspect'
            ? 'bg-[#C29A62]'
            : data.kind === 'evidence'
            ? 'bg-[#718A78]'
            : 'bg-[#E8E6DE]'
        }`}
      />
      <Handle type="target" position={Position.Top} className="!bg-[#C29A62] !w-2.5 !h-2.5" />

      <div className="flex items-start gap-2.5">
        {data.portraitUrl && (
          <img
            src={data.portraitUrl}
            alt={data.label}
            referrerPolicy="no-referrer"
            className="w-10 h-10 object-cover border border-[#B7B5AC]/25 shrink-0"
          />
        )}
        <div className="min-w-0">
          <p className="text-[9px] font-mono-bureau tracking-[0.16em] text-[#A3B3A4] uppercase">
            {data.kind === 'note' ? 'FIELD HYPOTHESIS' : data.kind}
          </p>
          <p className="text-xs font-medium text-[#E8E6DE] mt-0.5 leading-snug">{data.label}</p>
        </div>
      </div>
      <p className="text-[11px] font-mono-bureau text-[#B7B5AC]/80 mt-2 truncate border-t border-[#B7B5AC]/10 pt-1.5">
        {data.subtitle}
      </p>

      <Handle type="source" position={Position.Bottom} className="!bg-[#718A78] !w-2.5 !h-2.5" />
    </div>
  );
}

const nodeTypes = { bureauNode: BureauBoardNode };

type InvestigationBoardViewProps = {
  activeCase: CasePublic;
  progress: CaseProgress;
  onStateUpdate: (nextState: GameStatePayload) => void;
};

export function InvestigationBoardView({
  activeCase,
  progress,
  onStateUpdate,
}: InvestigationBoardViewProps) {
  const [noteTitle, setNoteTitle] = useState('');
  const [selectedSuspectToAdd, setSelectedSuspectToAdd] = useState(
    activeCase.suspects[0]?.id ?? ''
  );
  const [statusBanner, setStatusBanner] = useState<string | null>(null);

  const mapToFlowNodes = useCallback(
    (boardNodes: BoardNodeData[]): Node<BoardCardData>[] =>
      boardNodes.map((n) => {
        const matchedSuspect =
          n.kind === 'suspect'
            ? activeCase.suspects.find((s) => s.id === n.refId)
            : undefined;
        const portraitUrl =
          matchedSuspect?.portraitUrl ??
          (n.refId === 'subject' ? activeCase.briefing.subjectPortraitUrl : undefined);

        return {
          id: n.id,
          type: 'bureauNode',
          position: { x: n.x, y: n.y },
          data: { label: n.label, subtitle: n.subtitle, kind: n.kind, portraitUrl },
        };
      }),
    [activeCase.suspects, activeCase.briefing.subjectPortraitUrl]
  );

  const mapToFlowEdges = useCallback(
    (conns: CaseProgress['boardConnections']): Edge[] =>
      conns.map((c) => ({
        id: c.id,
        source: c.source,
        target: c.target,
        label: c.label,
        animated: c.isValidated,
        style: {
          stroke: c.isValidated ? '#C29A62' : '#718A78',
          strokeWidth: c.isValidated ? 2.5 : 1.5,
        },
        labelStyle: { fill: '#E8E6DE', fontSize: 10, fontFamily: 'IBM Plex Mono' },
        labelBgStyle: { fill: '#080A0C' },
      })),
    []
  );

  const [nodes, setNodes, onNodesChange] = useNodesState<Node<BoardCardData>>(
    mapToFlowNodes(progress.boardNodes)
  );
  const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(
    mapToFlowEdges(progress.boardConnections)
  );

  useEffect(() => {
    setNodes(mapToFlowNodes(progress.boardNodes));
    setEdges(mapToFlowEdges(progress.boardConnections));
  }, [progress.boardNodes, progress.boardConnections, mapToFlowNodes, mapToFlowEdges, setNodes, setEdges]);

  const handleConnect = async (connection: Connection) => {
    if (!connection.source || !connection.target) return;
    soundFx.playBoardConnect();
    setEdges((eds) => addEdge(connection, eds));
    try {
      const res = await bureauApi.connectBoardNodes(
        connection.source,
        connection.target,
        'THEORY LINK'
      );
      setStatusBanner(
        res.isValidated
          ? `VERIFIED CONNECTION (+${res.xpAwarded} XP): ${res.explanation}`
          : res.explanation
      );
      if (res.isValidated) soundFx.playCorrectDeduction();
      onStateUpdate(res.state);
    } catch (err) {
      soundFx.playErrorBuzz();
      setStatusBanner(err instanceof Error ? err.message : 'Failed to connect cards.');
    }
  };

  const handleAddSuspect = async () => {
    const s = activeCase.suspects.find((item) => item.id === selectedSuspectToAdd);
    if (!s) return;
    if (progress.boardNodes.some((n) => n.refId === s.id)) {
      setStatusBanner(`${s.name} is already pinned to the evidence wall.`);
      return;
    }
    soundFx.playFileOpen();
    const updated: BoardNodeData[] = [
      ...progress.boardNodes,
      {
        id: `node-${s.id}`,
        kind: 'suspect',
        label: s.name,
        subtitle: s.occupation,
        refId: s.id,
        x: 80 + (progress.boardNodes.length % 4) * 250,
        y: 80,
      },
    ];
    const res = await bureauApi.updateBoard({ boardNodes: updated });
    onStateUpdate(res.state);
  };

  const handleAddNote = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!noteTitle.trim()) return;
    soundFx.playFileOpen();
    const updated: BoardNodeData[] = [
      ...progress.boardNodes,
      {
        id: `node-note-${Date.now()}`,
        kind: 'note',
        label: noteTitle.trim(),
        subtitle: 'Detective Hypothesis',
        x: 160,
        y: 360,
      },
    ];
    setNoteTitle('');
    const res = await bureauApi.updateBoard({ boardNodes: updated });
    onStateUpdate(res.state);
  };

  const handleSaveLayout = async () => {
    soundFx.playClick();
    const synced: BoardNodeData[] = progress.boardNodes.map((orig) => {
      const moved = nodes.find((n) => n.id === orig.id);
      return moved
        ? { ...orig, x: Math.round(moved.position.x), y: Math.round(moved.position.y) }
        : orig;
    });
    const res = await bureauApi.updateBoard({ boardNodes: synced });
    onStateUpdate(res.state);
    setStatusBanner('Evidence wall coordinates saved.');
  };

  return (
    <div className="space-y-4">
      <header className="pb-4 border-b border-[#B7B5AC]/16 flex flex-col lg:flex-row lg:items-end justify-between gap-4">
        <div>
          <p className="font-mono-bureau text-[11px] tracking-[0.18em] text-[#A3B3A4]">
            CASE #{activeCase.caseNumber} // PHYSICAL DEDUCTION WALL
          </p>
          <h1 className="font-editorial text-3xl text-[#E8E6DE] mt-1">Investigation Board</h1>
          <p className="text-xs text-[#B7B5AC] mt-1">
            Pin suspects, drag photographs & records, and wire causal threads between bottom and
            top pins.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <select
            value={selectedSuspectToAdd}
            onChange={(e) => setSelectedSuspectToAdd(e.target.value)}
            className="px-3 py-1.5 bg-[#101214] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE]"
          >
            {activeCase.suspects.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={handleAddSuspect}
            className="px-3 py-1.5 bg-[#14171A] hover:bg-[#1A1E22] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE] flex items-center gap-1 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5 text-[#C29A62]" />
            <span>Pin Suspect</span>
          </button>
          <button
            type="button"
            onClick={handleSaveLayout}
            className="px-3 py-1.5 bg-[#14171A] hover:bg-[#1A1E22] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE] flex items-center gap-1 cursor-pointer"
          >
            <Save className="w-3.5 h-3.5 text-[#718A78]" />
            <span>Save Wall</span>
          </button>
        </div>
      </header>

      <ContextualTip
        tipId="board_intro"
        title="How the Board works"
        description="Pin suspects from the top-right dropdown, drag cards anywhere, and drag from a card's bottom pin to another card's top pin to test whether two clues are causally linked."
      />

      <form onSubmit={handleAddNote} className="flex gap-2">
        <input
          type="text"
          value={noteTitle}
          onChange={(e) => setNoteTitle(e.target.value)}
          placeholder="Pin a handwritten theory note onto the wall..."
          className="flex-1 px-3.5 py-2 bg-[#101214] border border-[#B7B5AC]/22 text-xs text-[#E8E6DE] focus:outline-none focus:border-[#C29A62]"
        />
        <button
          type="submit"
          className="px-4 py-2 bg-[#C29A62] hover:bg-[#d1aa73] text-[#080A0C] text-xs font-medium cursor-pointer whitespace-nowrap"
        >
          Pin Note
        </button>
      </form>

      {statusBanner && (
        <div className="p-3 bg-[#14171A] border border-[#C29A62]/40 text-xs font-mono-bureau text-[#E8E6DE]">
          {statusBanner}
        </div>
      )}

      <div className="h-[560px] w-full bg-[#07090B] border border-[#B7B5AC]/20 overflow-hidden">
        <ReactFlow
          nodes={nodes}
          edges={edges}
          nodeTypes={nodeTypes}
          onNodesChange={onNodesChange}
          onEdgesChange={onEdgesChange}
          onConnect={handleConnect}
          fitView
        >
          <Background color="rgba(183, 181, 172, 0.09)" gap={28} />
          <Controls />
        </ReactFlow>
      </div>
    </div>
  );
}
