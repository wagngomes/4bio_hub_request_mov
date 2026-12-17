import { Eye, EyeOff } from "lucide-react";
import { useState, type ComponentProps } from "react";

import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";

type PropriedadesDoCampoDeSenha = Omit<ComponentProps<typeof Input>, "type">;

/** Campo de senha com botão de mostrar e ocultar. */
export function CampoDeSenha({ className, ...propriedades }: PropriedadesDoCampoDeSenha) {
  const [senhaEstaVisivel, setSenhaEstaVisivel] = useState(false);
  const Icone = senhaEstaVisivel ? EyeOff : Eye;

  return (
    <div className="relative">
      <Input
        type={senhaEstaVisivel ? "text" : "password"}
        className={cn("pr-10", className)}
        {...propriedades}
      />
      <button
        type="button"
        onClick={() => setSenhaEstaVisivel((estaVisivel) => !estaVisivel)}
        aria-label={senhaEstaVisivel ? "Ocultar senha" : "Mostrar senha"}
        aria-pressed={senhaEstaVisivel}
        className="absolute inset-y-0 right-0 grid w-10 place-items-center rounded-r-md text-muted-foreground hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring focus-visible:outline-none"
      >
        <Icone aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
