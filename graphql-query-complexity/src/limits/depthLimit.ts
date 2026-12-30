// src/limits/depthLimit.ts
import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type FragmentDefinitionNode,
  type SelectionSetNode,
  type ValidationContext,
} from 'graphql';

// Validation rule: rejects operations nested deeper than maxDepth.
export function depthLimit(maxDepth: number) {
  return (context: ValidationContext): ASTVisitor => {
    const fragments = new Map<string, FragmentDefinitionNode>();
    for (const definition of context.getDocument().definitions) {
      if (definition.kind === Kind.FRAGMENT_DEFINITION) {
        fragments.set(definition.name.value, definition);
      }
    }

    // Remember the depth per fragment so reused fragments are only measured once
    const fragmentDepth = new Map<string, number>();

    const depthOf = (selectionSet: SelectionSetNode, visiting: Set<string>): number => {
      let max = 0;
      for (const selection of selectionSet.selections) {
        let depth = 0;
        if (selection.kind === Kind.FIELD) {
          // __typename, __schema and friends do not count
          if (selection.name.value.startsWith('__')) continue;
          depth = 1 + (selection.selectionSet ? depthOf(selection.selectionSet, visiting) : 0);
        } else if (selection.kind === Kind.INLINE_FRAGMENT) {
          depth = depthOf(selection.selectionSet, visiting);
        } else {
          const name = selection.name.value;
          const cached = fragmentDepth.get(name);
          const fragment = fragments.get(name);
          if (cached !== undefined) {
            depth = cached;
          } else if (fragment && !visiting.has(name)) {
            // Cycles are already reported by the standard rule NoFragmentCyclesRule
            visiting.add(name);
            depth = depthOf(fragment.selectionSet, visiting);
            visiting.delete(name);
            fragmentDepth.set(name, depth);
          }
        }
        max = Math.max(max, depth);
      }
      return max;
    };

    return {
      OperationDefinition(node) {
        const depth = depthOf(node.selectionSet, new Set());
        if (depth > maxDepth) {
          context.reportError(
            new GraphQLError(`Query too deep: ${depth} levels, allowed are ${maxDepth}.`, {
              nodes: [node],
            }),
          );
        }
      },
    };
  };
}
