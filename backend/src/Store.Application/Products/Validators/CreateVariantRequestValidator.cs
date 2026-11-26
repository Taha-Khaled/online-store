using FluentValidation;
using Store.Application.Products.Requests;
using Store.Domain;

namespace Store.Application.Products.Validators;

/// <summary>Variant create rules (spec FR-013). Color and size existence is checked by the service.</summary>
public sealed class CreateVariantRequestValidator : AbstractValidator<CreateVariantRequest>
{
    public CreateVariantRequestValidator()
    {
        RuleFor(request => request.ColorId).GreaterThan(0);
        RuleFor(request => request.SizeId).GreaterThan(0);
        RuleFor(request => request.Stock)
            .NotNull()
            .InclusiveBetween(0, StoreLimits.MaxStock);
    }
}
