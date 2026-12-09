import { Directive, effect, inject, input, TemplateRef, ViewContainerRef } from '@angular/core';
import type { Permission } from '@younizify/shared';
import { OrgContext } from '../org/org-context.service';

/**
 * Renders its content only when the current role has the permission.
 *
 *   <button *yzCan="'members:invite'">Invite</button>
 */
@Directive({ selector: '[yzCan]' })
export class CanDirective {
  private readonly org = inject(OrgContext);
  private readonly tpl = inject(TemplateRef);
  private readonly vcr = inject(ViewContainerRef);

  readonly yzCan = input.required<Permission>();

  constructor() {
    let shown = false;
    effect(() => {
      const allowed = this.org.can(this.yzCan());
      if (allowed && !shown) this.vcr.createEmbeddedView(this.tpl);
      if (!allowed && shown) this.vcr.clear();
      shown = allowed;
    });
  }
}
