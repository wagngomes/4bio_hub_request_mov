import { Link } from "@tanstack/react-router";
import { Eye, Lock, Search, Users } from "lucide-react";
import { useMemo, useState, type ReactNode } from "react";

import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import {
  useDefinirAtivo,
  useDefinirPerfil,
  useUsuarios,
} from "@/aplicacao/hooks/use-administracao";
import {
  calcularTravaDoUsuario,
  contarAdminsAtivos,
  type UsuarioDaAdministracao,
} from "@/dominio/administracao";
import { formatarData } from "@/dominio/formatos";
import { PERFIS, ROTULO_DO_PERFIL, type Perfil } from "@/dominio/perfil";
import { obterMensagemDoErro } from "@/infraestrutura/repositorios/erros";
import { AvisoDeErro } from "@/interface/comum/aviso-de-erro";
import { EsqueletoDeTabela } from "@/interface/comum/esqueletos";
import { EstadoVazio } from "@/interface/comum/estado-vazio";

// O Select do Radix não aceita valor vazio.
const OPCAO_SEM_PERFIL = "sem-perfil";

function converterOpcaoEmPerfil(opcao: string): Perfil | null {
  return PERFIS.find((perfil) => perfil === opcao) ?? null;
}

function filtrarUsuarios(usuarios: readonly UsuarioDaAdministracao[], busca: string) {
  const termo = busca.trim().toLowerCase();
  if (termo === "") return usuarios;
  return usuarios.filter(
    (usuario) =>
      usuario.nome.toLowerCase().includes(termo) || usuario.email.toLowerCase().includes(termo),
  );
}

export function AbaDeUsuarios({ idDoUsuarioAtual }: { idDoUsuarioAtual: string }) {
  const usuarios = useUsuarios();
  const definirPerfil = useDefinirPerfil();
  const definirAtivo = useDefinirAtivo();
  const [busca, setBusca] = useState("");
  const [usuarioAPromover, setUsuarioAPromover] = useState<UsuarioDaAdministracao | null>(null);

  const lista = useMemo(() => usuarios.data ?? [], [usuarios.data]);
  const quantidadeDeAdminsAtivos = contarAdminsAtivos(lista);
  const quantidadeAguardando = lista.filter((usuario) => usuario.perfil === null).length;
  const usuariosFiltrados = filtrarUsuarios(lista, busca);

  function alterarPerfil(usuario: UsuarioDaAdministracao, opcao: string) {
    const perfil = converterOpcaoEmPerfil(opcao);
    if (perfil === usuario.perfil) return;
    if (perfil === "admin") {
      setUsuarioAPromover(usuario);
      return;
    }
    definirPerfil.mutate({ idDoUsuario: usuario.id, perfil });
  }

  if (usuarios.isPending) return <EsqueletoDeTabela colunas={4} />;
  if (usuarios.isError) return <AvisoDeErro mensagem={obterMensagemDoErro(usuarios.error)} />;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="relative w-full max-w-sm">
          <Search
            aria-hidden="true"
            className="absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground"
          />
          <Input
            value={busca}
            onChange={(evento) => setBusca(evento.target.value)}
            placeholder="Buscar por nome ou e-mail"
            aria-label="Buscar usuário"
            className="pl-9"
          />
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {quantidadeAguardando > 0 && (
            <Badge variant="secondary" className="tabular-nums">
              {quantidadeAguardando} aguardando liberação
            </Badge>
          )}
          <Link
            to="/admin/tela-de-espera"
            className={buttonVariants({ variant: "outline", size: "sm" })}
          >
            <Eye aria-hidden="true" />
            Ver tela de espera
          </Link>
        </div>
      </div>

      {usuariosFiltrados.length === 0 ? (
        <EstadoVazio icone={Users} titulo="Nenhum usuário encontrado" />
      ) : (
        <div className="rounded-xl border bg-card">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Usuário</TableHead>
                <TableHead className="w-48">Perfil</TableHead>
                <TableHead className="w-24">Ativo</TableHead>
                <TableHead className="w-32">Cadastro</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {usuariosFiltrados.map((usuario) => {
                const trava = calcularTravaDoUsuario(
                  usuario,
                  idDoUsuarioAtual,
                  quantidadeDeAdminsAtivos,
                );
                const estaSalvando =
                  (definirPerfil.isPending && definirPerfil.variables.idDoUsuario === usuario.id) ||
                  (definirAtivo.isPending && definirAtivo.variables.idDoUsuario === usuario.id);
                const estaDesabilitado = trava !== null || estaSalvando;

                return (
                  <TableRow key={usuario.id} className={usuario.estaAtivo ? "" : "opacity-60"}>
                    <TableCell>
                      <p className="flex items-center gap-1.5 font-medium">
                        {usuario.nome}
                        {usuario.id === idDoUsuarioAtual && (
                          <span className="text-xs text-muted-foreground">(você)</span>
                        )}
                      </p>
                      <p className="text-xs text-muted-foreground">{usuario.email}</p>
                    </TableCell>
                    <TableCell>
                      <ExplicacaoDaTrava trava={trava}>
                        <Select
                          value={usuario.perfil ?? OPCAO_SEM_PERFIL}
                          onValueChange={(opcao) => alterarPerfil(usuario, opcao)}
                          disabled={estaDesabilitado || !usuario.estaAtivo}
                        >
                          <SelectTrigger
                            aria-label={`Perfil de ${usuario.nome}`}
                            className="h-8 w-44"
                          >
                            <SelectValue />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value={OPCAO_SEM_PERFIL}>
                              Sem perfil (aguardando)
                            </SelectItem>
                            {PERFIS.map((perfil) => (
                              <SelectItem key={perfil} value={perfil}>
                                {ROTULO_DO_PERFIL[perfil]}
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                      </ExplicacaoDaTrava>
                    </TableCell>
                    <TableCell>
                      <ExplicacaoDaTrava trava={trava}>
                        <Switch
                          checked={usuario.estaAtivo}
                          onCheckedChange={(estaAtivo) =>
                            definirAtivo.mutate({ idDoUsuario: usuario.id, estaAtivo })
                          }
                          disabled={estaDesabilitado}
                          aria-label={`${usuario.nome} está ativo`}
                        />
                      </ExplicacaoDaTrava>
                    </TableCell>
                    <TableCell className="text-sm text-muted-foreground tabular-nums">
                      {formatarData(usuario.criadoEm)}
                    </TableCell>
                  </TableRow>
                );
              })}
            </TableBody>
          </Table>
        </div>
      )}

      <AlertDialog
        open={usuarioAPromover !== null}
        onOpenChange={(estaAberto) => !estaAberto && setUsuarioAPromover(null)}
      >
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Promover a administrador?</AlertDialogTitle>
            <AlertDialogDescription>
              {usuarioAPromover?.nome} ({usuarioAPromover?.email}) vai poder gerenciar usuários,
              CDs, produtos e configurações. Os outros admins serão avisados por e-mail.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction
              onClick={() => {
                if (usuarioAPromover) {
                  definirPerfil.mutate({ idDoUsuario: usuarioAPromover.id, perfil: "admin" });
                }
                setUsuarioAPromover(null);
              }}
            >
              Promover
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
}

/** Controle travado ganha cadeado e tooltip com o motivo. */
function ExplicacaoDaTrava({ trava, children }: { trava: string | null; children: ReactNode }) {
  if (trava === null) return <>{children}</>;
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        {/* span: controle desabilitado não dispara eventos de ponteiro */}
        <span className="inline-flex items-center gap-2" tabIndex={0}>
          {children}
          <Lock aria-hidden="true" className="size-3.5 text-muted-foreground" />
        </span>
      </TooltipTrigger>
      <TooltipContent>{trava}</TooltipContent>
    </Tooltip>
  );
}
