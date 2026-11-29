using FluentValidation;
using Store.Application.Products.Requests;
using Store.Domain;

namespace Store.Application.Products.Validators;

/// <summary>Stock update rules (research R6 step 1): stock 0–<see cref="StoreLimits.MaxStock"/> and an 8-byte version token.</summary>
public sealed class UpdateVariantStockRequestValidator : AbstractValidator<UpdateVariantStockRequest>
{
    public const int VersionLength = 8;

    public UpdateVariantStockRequestValidator()
    {
        RuleFor(request => request.Stock)
            .NotNull()
            .InclusiveBetween(0, StoreLimits.MaxStock);
        RuleFor(request => request.Version)
            .Cascade(CascadeMode.Stop)
            .NotNull()
            .Must(version => version!.Length == VersionLength)
            .WithMessage("Version must be the token returned with the variant.");
    }
}
